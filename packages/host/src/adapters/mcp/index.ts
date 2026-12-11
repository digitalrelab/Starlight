import { randomBytes } from "node:crypto";
import { auth, UnauthorizedError } from "@modelcontextprotocol/sdk/client/auth.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Tool } from "@modelcontextprotocol/sdk/types.js";
import { type McpServerId, type McpServerStatus, SetupFailed } from "@starlight/contracts";
import { type McpConnection, McpServers } from "@starlight/core";
import { Effect, Layer, Option, Predicate, Semaphore } from "effect";
import { makeCancellation } from "#adapters/cancellation.ts";
import { Desktop } from "#adapters/desktop.ts";
import { attempt } from "#adapters/error.ts";
import { listenForCallback } from "#adapters/oauth-callback.ts";
import { resultOf, toolOf } from "./content.ts";
import { decodeLogin, encodeLogin, type Login, revokeLogin } from "./login.ts";
import { makeProvider, SignInNeeded } from "./provider.ts";
import { SERVER_URLS } from "./servers.ts";
import { ENDED, READY, SIGNED_OUT, UNREACHABLE, UNREADABLE } from "./statuses.ts";

const SIGN_IN_TIMEOUT = "5 minutes";

const CALL_TIMEOUT_MS = 10 * 60 * 1000;

const CLIENT = { name: "Starlight", version: "1" };

const loginName = (id: McpServerId) => `mcp-${id}`;

const randomToken = () => randomBytes(32).toString("base64url");

const isSignInNeeded = (error: unknown) =>
  error instanceof SignInNeeded || error instanceof UnauthorizedError;

const failWith = (reason: string) => (error: unknown) =>
  Effect.logWarning(reason, error).pipe(Effect.andThen(Effect.fail(new SetupFailed({ reason }))));

const listTools = async (client: Client) => {
  const tools: Array<Tool> = [];
  let cursor: string | undefined;
  do {
    const page = await client.listTools(cursor === undefined ? undefined : { cursor });
    tools.push(...page.tools);
    cursor = page.nextCursor;
  } while (cursor !== undefined);
  return tools.map(toolOf);
};

export const McpServersLive = Layer.effect(McpServers)(
  Effect.gen(function* () {
    const desktop = yield* Desktop;
    const lock = yield* Semaphore.make(1);
    const { cancelled, cancel } = yield* makeCancellation;
    const exclusively = <A, E>(task: Effect.Effect<A, E>) => Effect.uninterruptible(lock.withPermit(task));
    const logins = new Map<McpServerId, Option.Option<Login>>();
    const clients = new Map<McpServerId, Client>();

    const load = (id: McpServerId) =>
      Effect.suspend(() => {
        const known = logins.get(id);
        if (known) return Effect.succeed(known);
        return desktop.readLogin(loginName(id)).pipe(
          Effect.map(Option.flatMap(decodeLogin)),
          Effect.tap((login) => Effect.sync(() => logins.set(id, login))),
        );
      });

    const keep = (id: McpServerId, login: Login) =>
      Effect.suspend(() => {
        logins.set(id, Option.some(login));
        return desktop.saveLogin(loginName(id), encodeLogin(login));
      }).pipe(
        Effect.catch((error) =>
          Effect.logWarning("Couldn't save the MCP server login, so it lasts until Starlight quits", error),
        ),
      );

    const disconnect = (id: McpServerId) =>
      Effect.promise(async () => {
        const client = clients.get(id);
        clients.delete(id);
        await client?.close().catch(() => undefined);
      });

    const revoke = (id: McpServerId, login: Login) =>
      attempt(() => revokeLogin(SERVER_URLS[id], login)).pipe(
        Effect.catch((error) => Effect.logWarning("Couldn't revoke the MCP server login", error)),
      );

    const open = (id: McpServerId, login: Login) =>
      attempt(async () => {
        const { provider } = makeProvider(login.redirectUrl, login, {
          authorize: () => Promise.reject(new SignInNeeded()),
          save: (next) => Effect.runPromise(keep(id, next)),
        });
        const client = new Client(CLIENT);
        await client.connect(new StreamableHTTPClientTransport(SERVER_URLS[id], { authProvider: provider }));
        client.onclose = () => {
          if (clients.get(id) === client) clients.delete(id);
        };
        return client;
      });

    const connectClient = (id: McpServerId) =>
      lock.withPermit(
        Effect.gen(function* () {
          const cached = clients.get(id);
          if (cached) return cached;
          const login = yield* Effect.mapError(load(id), () => UNREADABLE);
          if (Option.isNone(login)) return yield* Effect.fail(SIGNED_OUT);
          const client = yield* open(id, login.value).pipe(
            Effect.catch((error) =>
              isSignInNeeded(error)
                ? Effect.fail(ENDED)
                : Effect.logWarning("Couldn't connect to the MCP server", error).pipe(
                    Effect.andThen(Effect.fail(UNREACHABLE)),
                  ),
            ),
          );
          clients.set(id, client);
          return client;
        }),
      );

    const connectionOf = (id: McpServerId, client: Client): McpConnection => {
      const forgetIfEnded = <A>(task: Effect.Effect<A, Error>) =>
        Effect.tapError(task, (error) => (isSignInNeeded(error) ? disconnect(id) : Effect.void));
      return {
        tools: attempt(() => listTools(client)).pipe(forgetIfEnded),
        call: (name, input) =>
          attempt((signal) =>
            client.callTool(
              { name, arguments: Predicate.isObject(input) ? (input as Record<string, unknown>) : {} },
              undefined,
              { signal, timeout: CALL_TIMEOUT_MS, resetTimeoutOnProgress: true },
            ),
          ).pipe(Effect.map(resultOf), forgetIfEnded),
      };
    };

    const connect = (id: McpServerId) => Effect.map(connectClient(id), (client) => connectionOf(id, client));

    const authorize = (id: McpServerId) =>
      Effect.gen(function* () {
        const state = randomToken();
        const callback = yield* listenForCallback(state);
        const serverUrl = SERVER_URLS[id];
        const { provider, login } = makeProvider(
          callback.redirectUri,
          {},
          {
            state,
            authorize: (url) => Effect.runPromise(desktop.openLink(url.href)),
            save: () => Promise.resolve(),
          },
        );
        if ((yield* attempt(() => auth(provider, { serverUrl }))) === "REDIRECT") {
          const code = yield* attempt(() => callback.code);
          yield* desktop.showApp;
          if (code === null) return yield* Effect.fail(new Error("The server didn't return a code"));
          yield* attempt(() => auth(provider, { serverUrl, authorizationCode: code }));
        }
        const signedIn = login();
        if (!signedIn) return yield* Effect.fail(new Error("The server didn't return a login"));
        return signedIn;
      }).pipe(Effect.scoped);

    const replace = (id: McpServerId, login: Login) =>
      Effect.gen(function* () {
        const previous = yield* Effect.orElseSucceed(load(id), Option.none);
        yield* disconnect(id);
        yield* keep(id, login);
        if (Option.isSome(previous)) yield* revoke(id, previous.value);
      });

    const signIn = (id: McpServerId) =>
      authorize(id).pipe(
        Effect.flatMap((login) => exclusively(replace(id, login))),
        Effect.catch(failWith("Sign-in didn’t finish. Try again.")),
        Effect.raceFirst(cancelled),
        Effect.timeoutOrElse({
          duration: SIGN_IN_TIMEOUT,
          orElse: () => Effect.fail(new SetupFailed({ reason: "Sign-in timed out. Try again." })),
        }),
      );

    const signOut = (id: McpServerId) =>
      Effect.gen(function* () {
        const login = yield* load(id);
        yield* disconnect(id);
        if (Option.isSome(login)) yield* revoke(id, login.value);
        yield* desktop.deleteLogin(loginName(id));
        logins.set(id, Option.none());
      }).pipe(Effect.catchTag("DesktopFailed", failWith("Couldn’t access your saved login. Try again.")));

    const status = (id: McpServerId) =>
      connectClient(id).pipe(
        Effect.as(READY),
        Effect.catch((failure: McpServerStatus) => Effect.succeed(failure)),
      );

    return {
      status,
      signIn,
      cancelSignIn: cancel,
      signOut: (id) => exclusively(signOut(id)),
      connect,
    };
  }),
);
