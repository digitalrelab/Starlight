import { createHash, randomBytes } from "node:crypto";
import type { StarchiveEnvironment } from "@starlight/contracts";
import { Starchive } from "@starlight/core";
import { Effect, Layer, Option, Redacted, Semaphore } from "effect";
import { Desktop } from "#adapters/desktop.ts";
import { attempt } from "#adapters/error.ts";
import { listenForCallback } from "#adapters/oauth-callback.ts";
import { failWith, makeSignIns } from "#adapters/sign-in.ts";
import { type Login, LoginEnded, makeApi } from "./api.ts";
import { environments } from "./environments.ts";
import { ENDED, SIGNED_OUT, UNREACHABLE, UNREADABLE } from "./statuses.ts";

const LOGIN = "starchive";

const randomToken = () => randomBytes(32).toString("base64url");

export const StarchiveLive = (environment: StarchiveEnvironment) =>
  Layer.effect(Starchive)(
    Effect.gen(function* () {
      const desktop = yield* Desktop;
      const api = makeApi(environments[environment]);
      const lock = yield* Semaphore.make(1);
      const signIns = yield* makeSignIns;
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
        const verifier = randomToken();
        const challenge = createHash("sha256").update(verifier).digest("base64url");
        const callback = yield* listenForCallback;
        const { state, redirectUri } = callback;
        yield* desktop.openLink(api.authorizeUrl({ state, challenge, redirectUri }));
        const code = yield* attempt(() => callback.code);
        yield* desktop.showApp;
        if (code === null) return yield* Effect.fail(new Error("Clerk didn't return a code"));
        return { code, verifier, redirectUri };
      }).pipe(Effect.scoped);

      const signIn = signIns.run(
        Effect.flatMap(authorize, (grant) =>
          exclusively(
            Effect.flatMap(
              attempt(() => api.exchange(grant)),
              replace,
            ),
          ),
        ),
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
        cancelSignIn: signIns.cancel,
        signOut: exclusively(signOut),
      };
    }),
  );
