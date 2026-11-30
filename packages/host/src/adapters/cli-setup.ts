import { type DeviceCode, SetupFailed } from "@starlight/contracts";
import { Effect, PubSub, Queue, Stream } from "effect";
import { type Command, runCommand } from "./command.ts";
import { asError } from "./error.ts";

export const attempt = <A>(task: (signal: AbortSignal) => Promise<A>) =>
  Effect.tryPromise({ try: task, catch: asError });

export const setupFailed = ({ message }: Error) => new SetupFailed({ reason: message });

export const signInWithCode = (
  prepare: Effect.Effect<Command, Error>,
  readCode: (stderr: string) => DeviceCode | undefined,
  verify: Effect.Effect<void, Error> = Effect.void,
) =>
  Stream.callback<DeviceCode, SetupFailed>((queue) =>
    Effect.gen(function* () {
      const command = yield* prepare;
      const onStderr = (stderr: string) => {
        const code = readCode(stderr);
        if (code !== undefined) Queue.offerUnsafe(queue, code);
      };
      yield* attempt((signal) => runCommand({ ...command, onStderr }, signal));
      yield* verify;
      yield* Queue.end(queue);
    }).pipe(Effect.mapError(setupFailed)),
  ).pipe(Stream.changesWith((a, b) => a.code === b.code && a.url === b.url));

export const makeCancellation = Effect.map(PubSub.unbounded<void>(), (cancellations) => ({
  cancelled: Effect.scoped(Effect.flatMap(PubSub.subscribe(cancellations), PubSub.take)),
  cancel: Effect.asVoid(PubSub.publish(cancellations, undefined)),
}));
