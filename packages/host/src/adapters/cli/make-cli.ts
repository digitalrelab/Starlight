import { type CliStatus, type DeviceCode, SetupFailed } from "@starlight/contracts";
import type { Cli } from "@starlight/core";
import { Effect, PubSub, Queue, Stream } from "effect";
import { type Command, runCommand } from "#adapters/command.ts";
import { attempt } from "#adapters/error.ts";
import { StopFailed } from "#adapters/process-tree/process-trees.ts";

const INSTALL_TIMEOUT = "10 minutes";

export type Run = (command: Command) => Effect.Effect<void, Error>;

interface Definition {
  readonly status: Effect.Effect<CliStatus>;
  readonly install: (run: Run) => Effect.Effect<void, Error>;
  readonly signIn: Effect.Effect<Command, Error>;
  readonly readCode: (stderr: string) => DeviceCode | undefined;
}

const setupFailed = ({ message }: Error) => new SetupFailed({ reason: message });

const makeRun =
  (onStopFailed: (error: StopFailed) => void): Run =>
  (command) =>
    Effect.acquireUseRelease(
      Effect.sync(() => {
        const controller = new AbortController();
        return { controller, running: runCommand(command, controller.signal) };
      }),
      ({ running }) => attempt(() => running),
      ({ controller, running }) =>
        Effect.promise(() => {
          controller.abort();
          return running.catch((error: unknown) => {
            if (error instanceof StopFailed) onStopFailed(error);
          });
        }),
    );

const runUntil = (work: (run: Run) => Effect.Effect<void, Error>, stop: Effect.Effect<void, Error>) =>
  Effect.gen(function* () {
    const stopFailures: Array<StopFailed> = [];
    const run = makeRun((error) => stopFailures.push(error));
    const exit = yield* Effect.exit(Effect.raceFirst(work(run), stop));
    const [stopFailure] = stopFailures;
    return yield* stopFailure ? Effect.fail(stopFailure) : exit;
  });

const installTimeout = Effect.andThen(
  Effect.sleep(INSTALL_TIMEOUT),
  Effect.fail(new Error("The installation took too long.")),
);

export const makeCli = ({ status, install, signIn, readCode }: Definition): Effect.Effect<Cli> =>
  Effect.gen(function* () {
    const cancellations = yield* PubSub.unbounded<void>();
    const cancelled = Effect.scoped(Effect.flatMap(PubSub.subscribe(cancellations), PubSub.take));

    const codes = Stream.callback<DeviceCode, SetupFailed>((queue) =>
      runUntil(
        Effect.fnUntraced(function* (run) {
          const command = yield* signIn;
          const onStderr = (stderr: string) => {
            const code = readCode(stderr);
            if (code !== undefined) Queue.offerUnsafe(queue, code);
          };
          const signedIn = yield* run({ ...command, onStderr }).pipe(
            Effect.andThen(status),
            Effect.map(({ _tag }) => _tag !== "SignedOut"),
            Effect.orElseSucceed(() => false),
          );
          if (!signedIn) return yield* Effect.fail(new Error("Sign-in didn’t finish. Try again."));
        }),
        cancelled,
      ).pipe(Effect.andThen(Queue.end(queue)), Effect.mapError(setupFailed)),
    ).pipe(Stream.changesWith((a, b) => a.code === b.code));

    return {
      status,
      install: runUntil(install, Effect.raceFirst(cancelled, installTimeout)).pipe(
        Effect.mapError(setupFailed),
      ),
      signIn: codes,
      cancelSetup: Effect.asVoid(PubSub.publish(cancellations, undefined)),
    };
  });
