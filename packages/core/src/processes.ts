import type {
  Actor,
  AgentProcess,
  AgentProcessStatus,
  ChatId,
  ProcessEnded,
  ProcessEnding,
  ProcessKind,
  ProcessPage,
} from "@starlight/contracts";
import {
  Clock,
  Context,
  Deferred,
  Effect,
  FiberHandle,
  FiberSet,
  Layer,
  PubSub,
  Queue,
  Redacted,
  Schedule,
  Semaphore,
  Stream,
} from "effect";
import { hideSecrets } from "./hide-secrets.ts";
import { keepRunning } from "./keep-running.ts";
import {
  AuditLog,
  type CommandOutput,
  type CommandResult,
  CurrentActor,
  IdGenerator,
  LocalServers,
  type ProcessCommand,
  type ProcessEnd,
  ProcessRunner,
  ProcessStore,
  type RunningProcess,
} from "./ports.ts";

const SCAN_DELAY = Schedule.min([Schedule.exponential("500 millis"), Schedule.spaced("10 seconds")]);
const READY_TIMEOUT = "8 seconds";
const ENDED_KEPT = 10;

interface NewProcess extends ProcessCommand {
  readonly kind: ProcessKind;
  readonly name: string;
}

type ProcessDetails = Omit<AgentProcess, "status" | "dismissed">;

export type ProcessStatus =
  | Exclude<AgentProcessStatus, { readonly _tag: "Running" }>
  | { readonly _tag: "Running"; readonly ports: ReadonlyArray<number> };

export interface ProcessSnapshot extends ProcessDetails, Pick<RunningProcess, "output"> {
  readonly status: ProcessStatus;
  readonly isLive: boolean;
  readonly holdsSecrets: boolean;
}

export interface EndedProcess {
  readonly chatId: ChatId;
  readonly update: ProcessEnded;
}

interface TrackedProcess {
  readonly chatId: ChatId;
  readonly details: ProcessDetails;
  readonly usesSecrets: boolean;
  readonly running: RunningProcess;
  readonly ready: Deferred.Deferred<void>;
  readonly settled: Deferred.Deferred<void>;
  readonly pathByPort: Map<number, string>;
  status: ProcessStatus;
  stoppedBy: Actor["_tag"] | null;
  stopFailed: boolean;
  dismissed: boolean;
  startReported: boolean;
}

const isEnded = ({ status }: TrackedProcess) => status._tag !== "Running" && status._tag !== "Stopping";

const endOf = ({ stoppedBy }: TrackedProcess, end: ProcessEnd): ProcessStatus => {
  if (end._tag === "StopFailed") return { _tag: "Failed", message: end.message };
  if (stoppedBy !== null) return { _tag: "Stopped", by: stoppedBy };
  return end.failure === null ? { _tag: "Finished" } : { _tag: "Failed", message: end.failure };
};

const unreportedEndingOf = ({ startReported, status }: TrackedProcess): ProcessEnding | null => {
  if (!startReported) return null;
  if (status._tag === "Finished" || status._tag === "Failed") return status;
  return status._tag === "Stopped" && status.by === "User" ? { _tag: "Stopped" } : null;
};

const userStatusOf = ({ status, pathByPort }: TrackedProcess): AgentProcessStatus => {
  if (status._tag !== "Running") return status;
  const pages = status.ports.flatMap((port) => {
    const path = pathByPort.get(port);
    return path === undefined ? [] : [{ port, path }];
  });
  return { _tag: "Running", pages };
};

const markPage = ({ pathByPort }: TrackedProcess, { port, path }: ProcessPage, forUser: boolean) => {
  const isMarked = pathByPort.get(port) === path;
  if (isMarked === forUser) return false;
  if (forUser) pathByPort.set(port, path);
  else pathByPort.delete(port);
  return true;
};

export class Processes extends Context.Service<
  Processes,
  {
    readonly start: (chatId: ChatId, process: NewProcess) => Effect.Effect<ProcessSnapshot, Error>;
    readonly refreshPorts: Effect.Effect<void>;
    readonly list: (chatId: ChatId) => ReadonlyArray<ProcessSnapshot>;
    readonly find: (chatId: ChatId, id: string) => ProcessSnapshot | undefined;
    readonly request: (
      chatId: ChatId,
      id: string,
      page: ProcessPage,
      forUser: boolean,
    ) => Effect.Effect<CommandResult, Error>;
    readonly hideSecrets: (chatId: ChatId, text: string) => string;
    readonly overview: (chatId: ChatId) => ReadonlyArray<AgentProcess>;
    readonly hasRunning: (chatId: ChatId) => boolean;
    readonly countRunning: (kind: ProcessKind) => number;
    readonly stop: (chatId: ChatId, id: string) => Effect.Effect<void, never, CurrentActor>;
    readonly dismiss: (chatId: ChatId, id: string) => Effect.Effect<void>;
    readonly forget: (chatId: ChatId) => Effect.Effect<void, never, CurrentActor>;
    readonly forgetSince: (chatId: ChatId, since: number) => Effect.Effect<void>;
    readonly changes: Stream.Stream<ChatId>;
    readonly endings: Stream.Stream<EndedProcess>;
    readonly interrupted: ReadonlyArray<EndedProcess>;
    readonly shutDown: Effect.Effect<void>;
  }
>()("@starlight/core/Processes") {
  static readonly layer = Layer.effect(Processes)(
    Effect.gen(function* () {
      const runner = yield* ProcessRunner;
      const servers = yield* LocalServers;
      const store = yield* ProcessStore;
      const audit = yield* AuditLog;
      const ids = yield* IdGenerator;
      const changes = yield* PubSub.unbounded<ChatId>();
      const endings = yield* Queue.unbounded<EndedProcess>();
      const followers = yield* FiberSet.make();
      const portWatch = yield* FiberHandle.make();
      const scanning = yield* Semaphore.make(1);
      const tracked = new Map<string, TrackedProcess>();
      const secrets = new Map<ChatId, ReadonlyArray<Redacted.Redacted>>();
      let shuttingDown = false;

      const secretsIn = (chatId: ChatId) => secrets.get(chatId) ?? [];

      const changed = (chatId: ChatId) => Effect.asVoid(PubSub.publish(changes, chatId));

      const inChat = (chatId: ChatId) => [...tracked.values()].filter((each) => each.chatId === chatId);

      const lookUp = (chatId: ChatId, id: string) => {
        const found = tracked.get(id);
        return found?.chatId === chatId ? found : undefined;
      };

      const hideSecretsIn = (chatId: ChatId, output: CommandOutput): CommandOutput => ({
        ...output,
        text: hideSecrets(output, secretsIn(chatId).map(Redacted.value)),
      });

      const snapshotOf = (process: TrackedProcess): ProcessSnapshot => {
        const { chatId, details, usesSecrets, running, status, stopFailed } = process;
        const isLive = !isEnded(process);
        return {
          ...details,
          status,
          isLive,
          holdsSecrets: usesSecrets && (isLive || stopFailed),
          output: () => hideSecretsIn(chatId, running.output()),
        };
      };

      const follow = Effect.fnUntraced(function* (process: TrackedProcess) {
        const { chatId, details, running, ready, settled } = process;
        const { id, kind, name, startedAt } = details;
        const end = yield* running.ended;
        process.status = endOf(process, end);
        if (end._tag === "StopFailed") {
          process.stopFailed = true;
          yield* Effect.logWarning(end.message);
        }
        const ending = unreportedEndingOf(process);
        tracked.delete(id);
        tracked.set(id, process);
        const removable = inChat(chatId).filter((each) => isEnded(each) && !each.stopFailed);
        for (const old of removable.slice(0, -ENDED_KEPT)) tracked.delete(old.details.id);
        yield* Deferred.succeed(ready, undefined);
        yield* Deferred.succeed(settled, undefined);
        yield* changed(chatId);
        if (shuttingDown && process.stoppedBy === null) return;
        if (ending)
          yield* Queue.offer(endings, {
            chatId,
            update: { _tag: "ProcessEnded", id, kind, name, startedAt, ending },
          });
        yield* store.remove(id);
      });

      const scanPorts = scanning.withPermit(
        Effect.gen(function* () {
          const scanned = [...tracked.values()].filter(({ status }) => status._tag === "Running");
          if (scanned.length === 0) return false;
          const found = yield* servers.ports(scanned.map(({ running }) => running.pid));
          for (const process of scanned) {
            const { chatId, running, ready, status, pathByPort } = process;
            const ports = found.get(running.pid) ?? [];
            if (status._tag !== "Running" || status.ports.join() === ports.join()) continue;
            process.status = { _tag: "Running", ports };
            yield* Deferred.succeed(ready, undefined);
            if (pathByPort.size > 0) yield* changed(chatId);
          }
          return true;
        }),
      );

      const watchPorts = scanPorts.pipe(
        Effect.repeat({ schedule: SCAN_DELAY, while: (hasRunning) => hasRunning }),
        keepRunning("Finding open ports"),
      );

      const launch = Effect.fnUntraced(function* (
        chatId: ChatId,
        { kind, name, command, directory, env }: NewProcess,
      ) {
        const id = yield* ids.next;
        const startedAt = yield* Clock.currentTimeMillis;
        yield* store.add({ id, chatId, kind, name, startedAt });
        const running = yield* runner
          .start({ command, directory, env })
          .pipe(Effect.onError(() => store.remove(id)));
        const given = Object.values(env);
        secrets.set(chatId, [...secretsIn(chatId), ...given]);
        const process: TrackedProcess = {
          chatId,
          details: {
            id,
            kind,
            name,
            command,
            directory,
            startedAt,
          },
          usesSecrets: given.length > 0,
          running,
          ready: yield* Deferred.make<void>(),
          settled: yield* Deferred.make<void>(),
          pathByPort: new Map(),
          status: { _tag: "Running", ports: [] },
          stoppedBy: null,
          stopFailed: false,
          dismissed: false,
          startReported: false,
        };
        tracked.set(process.details.id, process);
        yield* FiberSet.run(followers, follow(process));
        yield* FiberHandle.run(portWatch, watchPorts);
        yield* changed(chatId);
        return process;
      }, Effect.uninterruptible);

      const interrupted = (yield* store.takeAll).map(({ chatId, ...process }): EndedProcess => ({
        chatId,
        update: { _tag: "ProcessEnded", ...process, ending: { _tag: "Interrupted" } },
      }));

      const requestStop = (process: TrackedProcess, by: Actor["_tag"]) =>
        Effect.suspend(() => {
          if (process.status._tag !== "Running") return Effect.succeed(false);
          process.status = { _tag: "Stopping" };
          process.stoppedBy = by;
          process.running.stop();
          return Effect.as(changed(process.chatId), true);
        });

      const stopAll = (targets: ReadonlyArray<TrackedProcess>, by: Actor["_tag"]) =>
        Effect.forEach(
          targets,
          (process) => Effect.andThen(requestStop(process, by), Deferred.await(process.settled)),
          { concurrency: "unbounded", discard: true },
        );

      return Processes.of({
        start: Effect.fn("Processes.start")(function* (chatId, input) {
          const process = yield* launch(chatId, input);
          yield* Effect.timeoutOption(Deferred.await(process.ready), READY_TIMEOUT).pipe(
            Effect.ensuring(Effect.sync(() => (process.startReported = true))),
          );
          return snapshotOf(process);
        }),
        refreshPorts: Effect.ignore(scanPorts, { log: true }),
        list: (chatId) => inChat(chatId).map(snapshotOf),
        find: (chatId, id) => {
          const found = lookUp(chatId, id);
          return found && snapshotOf(found);
        },
        request: Effect.fn("Processes.request")(function* (chatId, id, page, forUser) {
          const process = lookUp(chatId, id);
          if (process?.status._tag !== "Running")
            return yield* Effect.fail(new Error("This process isn't running."));
          const { failure, stdout, stderr } = yield* servers.request(process.running.pid, page);
          const canMark = !forUser || failure === null;
          if (canMark && markPage(process, page, forUser)) yield* changed(chatId);
          return {
            failure,
            stdout: hideSecretsIn(chatId, stdout),
            stderr: hideSecretsIn(chatId, stderr),
          };
        }),
        hideSecrets: (chatId, text) => hideSecretsIn(chatId, { text, startCut: false, endCut: false }).text,
        overview: (chatId) =>
          inChat(chatId).map((process) => ({
            ...process.details,
            status: userStatusOf(process),
            dismissed: process.dismissed,
          })),
        hasRunning: (chatId) => inChat(chatId).some((process) => !isEnded(process)),
        countRunning: (kind) =>
          [...tracked.values()].filter((process) => process.details.kind === kind && !isEnded(process))
            .length,
        stop: Effect.fn("Processes.stop")(function* (chatId, id) {
          const process = lookUp(chatId, id);
          if (!process) return;
          const actor = yield* CurrentActor;
          const { command, directory } = process.details;
          if (yield* requestStop(process, actor._tag))
            yield* audit.record({
              actor,
              action: "StopProcess",
              target: JSON.stringify({ chatId, command, directory }),
            });
          yield* Deferred.await(process.settled);
        }),
        dismiss: (chatId, id) =>
          Effect.suspend(() => {
            const process = lookUp(chatId, id);
            if (!process || !isEnded(process)) return Effect.void;
            process.dismissed = true;
            return changed(chatId);
          }),
        forget: Effect.fn("Processes.forget")(function* (chatId) {
          const actor = yield* CurrentActor;
          const forgotten = inChat(chatId);
          yield* stopAll(forgotten, actor._tag);
          for (const { details } of forgotten) tracked.delete(details.id);
          secrets.delete(chatId);
        }),
        forgetSince: Effect.fn("Processes.forgetSince")(function* (chatId, since) {
          const forgotten = inChat(chatId).filter(({ details }) => details.startedAt >= since);
          if (forgotten.length === 0) return;
          yield* stopAll(forgotten, "User");
          for (const { details, stopFailed } of forgotten) if (!stopFailed) tracked.delete(details.id);
          yield* changed(chatId);
        }),
        changes: Stream.fromPubSub(changes),
        endings: Stream.fromQueue(endings),
        interrupted,
        shutDown: Effect.suspend(() => {
          shuttingDown = true;
          const live = [...tracked.values()].filter((process) => !isEnded(process));
          for (const { running } of live) running.stop();
          return Effect.forEach(live, ({ settled }) => Deferred.await(settled), {
            concurrency: "unbounded",
            discard: true,
          });
        }),
      });
    }),
  );
}
