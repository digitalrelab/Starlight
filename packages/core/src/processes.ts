import type { Actor, AgentProcess, AgentProcessStatus, ChatId } from "@starlight/contracts";
import { Clock, Context, Deferred, Effect, FiberSet, Layer, PubSub, Schedule, Stream } from "effect";
import { keepRunning } from "./keep-running.ts";
import {
  AuditLog,
  type CommandOutput,
  CurrentActor,
  IdGenerator,
  type LongCommand,
  type LongProcess,
  ProcessRunner,
} from "./ports.ts";

const PORTS_INTERVAL = "2 seconds";
const READY_INTERVAL = "500 millis";
const READY_TIMEOUT = "8 seconds";
const ENDED_KEPT = 10;

export type ProcessStatus =
  | AgentProcessStatus
  | { readonly _tag: "Finished" }
  | { readonly _tag: "Stopped"; readonly by: Actor["_tag"] };

interface NewProcess extends LongCommand {
  readonly name: string;
}

export interface TrackedProcess extends NewProcess {
  readonly id: string;
  readonly startedAt: number;
  readonly status: ProcessStatus;
  readonly output: CommandOutput;
}

interface Tracked {
  readonly chatId: ChatId;
  readonly details: Omit<AgentProcess, "status">;
  readonly running: LongProcess;
  readonly settled: Deferred.Deferred<void>;
  status: ProcessStatus;
  stoppedBy: Actor["_tag"];
  dismissed: boolean;
}

const isEnded = ({ status }: Tracked) => status._tag !== "Running" && status._tag !== "Stopping";

const endOf = ({ status, stoppedBy }: Tracked, failure: string | null): ProcessStatus => {
  if (status._tag === "Stopping") return { _tag: "Stopped", by: stoppedBy };
  return failure === null ? { _tag: "Finished" } : { _tag: "Failed", message: failure };
};

const snapshotOf = ({ details, status, running }: Tracked): TrackedProcess => ({
  ...details,
  status,
  output: running.output(),
});

export class Processes extends Context.Service<
  Processes,
  {
    readonly start: (chatId: ChatId, process: NewProcess) => Effect.Effect<string, Error>;
    readonly whenReady: (chatId: ChatId, id: string) => Effect.Effect<void>;
    readonly refresh: Effect.Effect<void>;
    readonly all: (chatId: ChatId) => ReadonlyArray<TrackedProcess>;
    readonly find: (chatId: ChatId, id: string) => TrackedProcess | undefined;
    readonly shown: (chatId: ChatId) => ReadonlyArray<AgentProcess>;
    readonly stop: (chatId: ChatId, id: string) => Effect.Effect<void, never, CurrentActor>;
    readonly dismiss: (chatId: ChatId, id: string) => Effect.Effect<void>;
    readonly forget: (chatId: ChatId) => Effect.Effect<void>;
    readonly changes: Stream.Stream<ChatId>;
  }
>()("@starlight/core/Processes") {
  static readonly layer = Layer.effect(Processes)(
    Effect.gen(function* () {
      const runner = yield* ProcessRunner;
      const audit = yield* AuditLog;
      const ids = yield* IdGenerator;
      const changes = yield* PubSub.unbounded<ChatId>();
      const followers = yield* FiberSet.make();
      const tracked = new Map<string, Tracked>();

      const changed = (chatId: ChatId) => Effect.asVoid(PubSub.publish(changes, chatId));

      const inChat = (chatId: ChatId) => [...tracked.values()].filter((each) => each.chatId === chatId);

      const lookUp = (chatId: ChatId, id: string) => {
        const found = tracked.get(id);
        return found?.chatId === chatId ? found : undefined;
      };

      const follow = (process: Tracked) =>
        Effect.gen(function* () {
          const failure = yield* process.running.ended;
          process.status = endOf(process, failure);
          for (const old of inChat(process.chatId).filter(isEnded).slice(0, -ENDED_KEPT))
            tracked.delete(old.details.id);
          yield* Deferred.succeed(process.settled, undefined);
          yield* changed(process.chatId);
        });

      const refresh = Effect.gen(function* () {
        const running = [...tracked.values()].filter(({ status }) => status._tag === "Running");
        if (running.length === 0) return;
        const portsOf = yield* runner.ports(running.map((process) => process.running.pid));
        for (const process of running) {
          const { status } = process;
          const ports = portsOf.get(process.running.pid) ?? [];
          if (status._tag !== "Running" || status.ports.join() === ports.join()) continue;
          process.status = { _tag: "Running", ports };
          yield* changed(process.chatId);
        }
      });

      const end = (process: Tracked) =>
        Effect.gen(function* () {
          if (isEnded(process)) return;
          process.status = { _tag: "Stopping" };
          process.running.stop();
          yield* changed(process.chatId);
          yield* Deferred.await(process.settled);
        });

      yield* refresh.pipe(
        Effect.repeat(Schedule.spaced(PORTS_INTERVAL)),
        keepRunning("Finding open ports"),
        Effect.forkScoped,
      );

      return Processes.of({
        start: Effect.fn("Processes.start")(function* (chatId, { name, command, directory }) {
          const id = yield* ids.next;
          const settled = yield* Deferred.make<void>();
          const running = yield* runner.start({ command, directory });
          const startedAt = yield* Clock.currentTimeMillis;
          const process: Tracked = {
            chatId,
            details: { id, name, command, directory, startedAt },
            running,
            settled,
            status: { _tag: "Running", ports: [] },
            stoppedBy: "User",
            dismissed: false,
          };
          tracked.set(id, process);
          yield* FiberSet.run(followers, follow(process));
          yield* changed(chatId);
          return id;
        }, Effect.uninterruptible),
        whenReady: (chatId, id) =>
          refresh.pipe(
            Effect.map(() => {
              const status = lookUp(chatId, id)?.status;
              return status?._tag !== "Running" || status.ports.length > 0;
            }),
            Effect.repeat({ until: (ready) => ready, schedule: Schedule.spaced(READY_INTERVAL) }),
            Effect.timeoutOption(READY_TIMEOUT),
            Effect.asVoid,
          ),
        refresh,
        all: (chatId) => inChat(chatId).map(snapshotOf),
        find: (chatId, id) => {
          const found = lookUp(chatId, id);
          return found && snapshotOf(found);
        },
        shown: (chatId) =>
          inChat(chatId).flatMap(({ details, status, dismissed }) =>
            dismissed || status._tag === "Finished" || status._tag === "Stopped"
              ? []
              : [{ ...details, status }],
          ),
        stop: Effect.fn("Processes.stop")(function* (chatId, id) {
          const process = lookUp(chatId, id);
          if (!process || isEnded(process)) return;
          if (process.status._tag === "Running") {
            const actor = yield* CurrentActor;
            const { command, directory } = process.details;
            process.stoppedBy = actor._tag;
            yield* audit.record({
              actor,
              action: "StopProcess",
              target: JSON.stringify({ chatId, command, directory }),
            });
          }
          yield* end(process);
        }),
        dismiss: (chatId, id) =>
          Effect.suspend(() => {
            const process = lookUp(chatId, id);
            if (!process || !isEnded(process)) return Effect.void;
            process.dismissed = true;
            return changed(chatId);
          }),
        forget: (chatId) =>
          Effect.suspend(() =>
            Effect.forEach(
              inChat(chatId),
              (process) =>
                Effect.andThen(
                  end(process),
                  Effect.sync(() => tracked.delete(process.details.id)),
                ),
              { concurrency: "unbounded", discard: true },
            ),
          ),
        changes: Stream.fromPubSub(changes),
      });
    }),
  );
}
