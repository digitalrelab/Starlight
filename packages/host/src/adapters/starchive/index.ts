import { createHash, randomBytes } from "node:crypto";
import { SetupFailed, type StarchiveEnvironment } from "@starlight/contracts";
import { Starchive } from "@starlight/core";
import { Effect, Layer, Option, Redacted, Semaphore } from "effect";
import { makeCancellation } from "#adapters/cancellation.ts";
import { Desktop } from "#adapters/desktop.ts";
import { attempt } from "#adapters/error.ts";
import { listenForCallback } from "#adapters/oauth-callback.ts";
import { type Login, LoginEnded, makeApi } from "./api.ts";
import { environments } from "./environments.ts";
import { ENDED, SIGNED_OUT, UNREACHABLE, UNREADABLE } from "./statuses.ts";

const SIGN_IN_TIMEOUT = "5 minutes";

const LOGIN = "starchive";

const randomToken = () => randomBytes(32).toString("base64url");

const failWith = (reason: string) => (error: unknown) =>
  Effect.logWarning(reason, error).pipe(Effect.andThen(Effect.fail(new SetupFailed({ reason }))));

export const StarchiveLive = (environment: StarchiveEnvironment) =>
  Layer.effect(Starchive)(
    Effect.gen(function* () {
      const desktop = yield* Desktop;
      const api = makeApi(environments[environment]);
      const lock = yield* Semaphore.make(1);
      const { cancelled, cancel } = yield* makeCancellation;
      const exclusively = <A, E>(task: Effect.Effect<A, E>) => Effect.uninterruptible(lock.withPermit(task));
      let current: Option.Option<Login> | undefined;

      const load = Effect.gen(function* () {
        current ??= Option.map(yield* desktop.readLogin(LOGIN), (saved) => ({
          refreshToken: Redacted.value(saved),
        }));
        return current;
      });

      const keep = (login: Login) =>
        Effect.suspend(() => {
          const previous = current && Option.getOrUndefined(current);
          current = Option.some(login);
          return previous?.refreshToken === login.refreshToken
            ? Effect.void
            : desktop.saveLogin(LOGIN, Redacted.make(login.refreshToken));
        }).pipe(
          Effect.catch((error) =>
            Effect.logWarning("Couldn't save the Starchive login, so it lasts until Starlight quits", error),
          ),
        );

      const replace = (login: Login) =>
        Effect.gen(function* () {
          const previous = yield* Effect.orElseSucceed(load, Option.none);
          yield* keep(login);
          if (Option.isNone(previous)) return;
          yield* attempt(() => api.revoke(previous.value)).pipe(
            Effect.catch((error) => Effect.logWarning("Couldn't revoke the previous Starchive login", error)),
          );
        });

      const request = <A>(task: () => Promise<A>) =>
        attempt(task).pipe(
          Effect.catch((error) =>
            error instanceof LoginEnded
              ? Effect.fail(ENDED)
              : Effect.logWarning("Couldn't check the Starchive account", error).pipe(
                  Effect.andThen(Effect.fail(UNREACHABLE)),
                ),
          ),
        );

      const check = Effect.gen(function* () {
        const login = yield* Effect.mapError(load, () => UNREADABLE);
        if (Option.isNone(login)) return SIGNED_OUT;
        const { accessToken, refreshToken } = login.value;
        const known = accessToken === undefined ? null : yield* request(() => api.readStatus(accessToken));
        if (known) return known;
        const renewed = yield* request(() => api.refresh(refreshToken)).pipe(
          Effect.tap(keep),
          Effect.uninterruptible,
        );
        return (yield* request(() => api.readStatus(renewed.accessToken))) ?? ENDED;
      });

      const authorize = Effect.gen(function* () {
        const state = randomToken();
        const verifier = randomToken();
        const challenge = createHash("sha256").update(verifier).digest("base64url");
        const callback = yield* listenForCallback(state);
        const { redirectUri } = callback;
        yield* desktop.openLink(api.authorizeUrl({ state, challenge, redirectUri }));
        const code = yield* attempt(() => callback.code);
        yield* desktop.showApp;
        if (code === null) return yield* Effect.fail(new Error("Clerk didn't return a code"));
        return { code, verifier, redirectUri };
      }).pipe(Effect.scoped);

      const signIn = authorize.pipe(
        Effect.flatMap((grant) =>
          exclusively(
            Effect.flatMap(
              attempt(() => api.exchange(grant)),
              replace,
            ),
          ),
        ),
        Effect.catch(failWith("Sign-in didn’t finish. Try again.")),
        Effect.raceFirst(cancelled),
        Effect.timeoutOrElse({
          duration: SIGN_IN_TIMEOUT,
          orElse: () => Effect.fail(new SetupFailed({ reason: "Sign-in timed out. Try again." })),
        }),
      );

      const signOut = Effect.gen(function* () {
        const login = yield* load;
        if (Option.isSome(login)) {
          yield* attempt(() => api.revoke(login.value)).pipe(
            Effect.catch(failWith("Check your connection and try again.")),
          );
        }
        yield* desktop.deleteLogin(LOGIN);
        current = Option.none();
      }).pipe(Effect.catchTag("DesktopFailed", failWith("Couldn’t access your saved login. Try again.")));

      return {
        status: lock.withPermit(Effect.catch(check, (status) => Effect.succeed(status))),
        signIn,
        cancelSignIn: cancel,
        signOut: exclusively(signOut),
      };
    }),
  );
