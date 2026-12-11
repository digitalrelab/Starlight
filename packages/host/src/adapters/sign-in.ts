import { SetupFailed } from "@starlight/contracts";
import { Effect } from "effect";
import { makeCancellation } from "#adapters/cancellation.ts";

const TIMEOUT = "5 minutes";

export const failWith = (reason: string) => (error: unknown) =>
  Effect.logWarning(reason, error).pipe(Effect.andThen(Effect.fail(new SetupFailed({ reason }))));

export const makeSignIns = Effect.map(makeCancellation, ({ cancelled, cancel }) => ({
  run: <A, E>(signIn: Effect.Effect<A, E>) =>
    signIn.pipe(
      Effect.asVoid,
      Effect.catch(failWith("Sign-in didn’t finish. Try again.")),
      Effect.raceFirst(cancelled),
      Effect.timeoutOrElse({
        duration: TIMEOUT,
        orElse: () => Effect.fail(new SetupFailed({ reason: "Sign-in timed out. Try again." })),
      }),
    ),
  cancel,
}));
