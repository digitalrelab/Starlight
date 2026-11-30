import { type CliStatus, type DeviceCode, SetupFailed } from "@starlight/contracts";
import type { Cli } from "@starlight/core";
import { Effect, PubSub, Queue, Stream } from "effect";
import { type Command, runCommand } from "#adapters/command.ts";
import { attempt } from "#adapters/error.ts";

const INSTALL_TIMEOUT = "10 minutes";

interface Definition {
  readonly status: Effect.Effect<CliStatus>;
  readonly install: Effect.Effect<void, Error>;
  readonly signIn: Effect.Effect<Command, Error>;
  readonly readCode: (stderr: string) => DeviceCode | undefined;
}

const setupFailed = ({ message }: Error) => new SetupFailed({ reason: message });

export const makeCli = ({ status, install, signIn, readCode }: Definition): Effect.Effect<Cli> =>
  Effect.gen(function* () {
    const cancellations = yield* PubSub.unbounded<void>();
    const cancelled = Effect.scoped(Effect.flatMap(PubSub.subscribe(cancellations), PubSub.take));

    const codes = Stream.callback<DeviceCode, SetupFailed>((queue) =>
      Effect.gen(function* () {
        const command = yield* signIn;
        const onStderr = (stderr: string) => {
          const code = readCode(stderr);
          if (code !== undefined) Queue.offerUnsafe(queue, code);
        };
        const signedIn = yield* attempt((signal) => runCommand({ ...command, onStderr }, signal)).pipe(
          Effect.andThen(status),
          Effect.map(({ _tag }) => _tag !== "SignedOut"),
          Effect.orElseSucceed(() => false),
        );
        if (!signedIn) return yield* Effect.fail(new Error("Sign-in didn’t finish. Try again."));
        yield* Queue.end(queue);
      }).pipe(Effect.mapError(setupFailed)),
    ).pipe(Stream.changesWith((a, b) => a.code === b.code));

    return {
      status,
      install: install.pipe(
        Effect.timeoutOrElse({
          duration: INSTALL_TIMEOUT,
          orElse: () => Effect.fail(new Error("The installation took too long.")),
        }),
        Effect.mapError(setupFailed),
        Effect.raceFirst(cancelled),
      ),
      signIn: Stream.interruptWhen(codes, cancelled),
      cancelSetup: Effect.asVoid(PubSub.publish(cancellations, undefined)),
    };
  });
