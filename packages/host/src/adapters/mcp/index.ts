import { auth, UnauthorizedError } from "@modelcontextprotocol/sdk/client/auth.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { type Tool, ToolListChangedNotificationSchema } from "@modelcontextprotocol/sdk/types.js";
import type { McpServerId, McpServerStatus } from "@starlight/contracts";
import { type McpConnection, McpServers, type McpTool } from "@starlight/core";
import { Duration, Effect, Layer, Option, Record, Semaphore } from "effect";
import { Desktop } from "#adapters/desktop.ts";
import { attempt } from "#adapters/error.ts";
import { listenForCallback } from "#adapters/oauth-callback.ts";
import { failWith, makeSignIns } from "#adapters/sign-in.ts";
import { isForModel, resultOf, toolOf } from "./content.ts";
import { decodeLogin, encodeLogin, type Login, revokeLogin } from "./login.ts";
import { makeProvider, SignInNeeded } from "./provider.ts";
import { SERVER_URLS } from "./servers.ts";
import { ENDED, READY, SIGNED_OUT, UNREACHABLE, UNREADABLE } from "./statuses.ts";

const CALL_TIMEOUT = Duration.toMillis("10 minutes");

const REVOKE_TIMEOUT = "10 seconds";

const CLIENT = { name: "Starlight", version: "1" };

const loginName = (id: McpServerId) => `mcp-${id}`;

const isSignInNeeded = (error: unknown) =>
  error instanceof SignInNeeded || error instanceof UnauthorizedError;

const listTools = async (client: Client) => {
  const tools: Array<Tool> = [];
  let cursor: string | undefined;
  do {
    const page = await client.listTools(cursor === undefined ? undefined : { cursor });
    tools.push(...page.tools);
    cursor = page.nextCursor;
  } while (cursor !== undefined);
  return tools.filter(isForModel).map(toolOf);
};

export const McpServersLive = Layer.effect(McpServers)(
  Effect.gen(function* () {
    const desktop = yield* Desktop;
    const lock = yield* Semaphore.make(1);
    const signIns = yield* Effect.all(Record.map(SERVER_URLS, () => makeSignIns));
    const exclusively = <A, E>(task: Effect.Effect<A, E>) => Effect.uninterruptible(lock.withPermit(task));
    const logins = new Map<McpServerId, Option.Option<Login>>();
    const clients = new Map<McpServerId, Client>();
    const toolLists = new WeakMap<Client, Promise<ReadonlyArray<McpTool>>>();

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

    const forget = (id: McpServerId) =>
      desktop
        .deleteLogin(loginName(id))
        .pipe(Effect.tap(() => Effect.sync(() => logins.set(id, Option.none()))));

    const disconnect = (id: McpServerId) =>
      Effect.promise(async () => {
        const client = clients.get(id);
        clients.delete(id);
        await client?.close().catch(() => undefined);
      });

    const revoke = (id: McpServerId) =>
      Option.match({
        onNone: () => Effect.void,
        onSome: (login: Login) =>
          attempt((signal) => revokeLogin(SERVER_URLS[id], login, signal)).pipe(
            Effect.timeout(REVOKE_TIMEOUT),
            Effect.catch((error) => Effect.logWarning("Couldn't revoke the MCP server login", error)),
          ),
      });

    const replace = (id: McpServerId, next: Option.Option<Login>) =>
      Effect.gen(function* () {
        const previous = yield* Effect.orElseSucceed(load(id), Option.none);
        yield* disconnect(id);
        yield* Option.match(next, { onNone: () => forget(id), onSome: (login) => keep(id, login) });
        return previous;
      });

    const open = (id: McpServerId, login: Login) =>
      attempt(async (signal) => {
        const client = new Client(CLIENT);
        signal.addEventListener("abort", () => void client.close(), { once: true });
        let closed = false;
        client.onclose = () => {
          closed = true;
          if (clients.get(id) === client) clients.delete(id);
        };
        const { provider } = makeProvider(login, {
          authorize: () => Promise.reject(new SignInNeeded()),
          save: (next) => (closed ? Promise.resolve() : Effect.runPromise(keep(id, next))),
        });
        client.setNotificationHandler(ToolListChangedNotificationSchema, () => {
          toolLists.delete(client);
        });
        await client.connect(new StreamableHTTPClientTransport(SERVER_URLS[id], { authProvider: provider }));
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

    const toolsOf = (client: Client) => {
      const cached = toolLists.get(client);
      if (cached) return cached;
      const listed = listTools(client);
      toolLists.set(client, listed);
      listed.catch(() => {
        if (toolLists.get(client) === listed) toolLists.delete(client);
      });
      return listed;
    };

    const connectionOf = (id: McpServerId, client: Client): McpConnection => {
      const ended = Effect.andThen(disconnect(id), Effect.fail(ENDED));
      return {
        tools: attempt(() => toolsOf(client)).pipe(
          Effect.catch((error) =>
            isSignInNeeded(error)
              ? ended
              : Effect.logWarning("Couldn't list the MCP server's tools", error).pipe(
                  Effect.andThen(Effect.fail(UNREACHABLE)),
                ),
          ),
        ),
        call: (name, input) =>
          attempt((signal) =>
            client.callTool({ name, arguments: input }, undefined, {
              signal,
              timeout: CALL_TIMEOUT,
              resetTimeoutOnProgress: true,
            }),
          ).pipe(
            Effect.map(resultOf),
            Effect.catch((error) => (isSignInNeeded(error) ? ended : Effect.fail(error))),
          ),
      };
    };

    const authorize = (id: McpServerId) =>
      Effect.gen(function* () {
        const { state, redirectUri, code } = yield* listenForCallback;
        const serverUrl = SERVER_URLS[id];
        const { provider, login } = makeProvider(
          { redirectUrl: redirectUri },
          { state, authorize: (url) => Effect.runPromise(desktop.openLink(url.href)) },
        );
        if ((yield* attempt(() => auth(provider, { serverUrl }))) === "REDIRECT") {
          const received = yield* attempt(() => code);
          yield* desktop.showApp;
          if (received === null) return yield* Effect.fail(new Error("The server didn't return a code"));
          yield* attempt(() => auth(provider, { serverUrl, authorizationCode: received }));
        }
        const signedIn = login();
        if (!signedIn) return yield* Effect.fail(new Error("The server didn't return a login"));
        return signedIn;
      }).pipe(Effect.scoped);

    return {
      status: (id) =>
        connectClient(id).pipe(
          Effect.as(READY),
          Effect.catch((failure: McpServerStatus) => Effect.succeed(failure)),
        ),
      signIn: (id) =>
        signIns[id].run(
          authorize(id).pipe(
            Effect.flatMap((login) => exclusively(replace(id, Option.some(login)))),
            Effect.flatMap(revoke(id)),
          ),
        ),
      cancelSignIn: (id) => signIns[id].cancel,
      signOut: (id) =>
        exclusively(replace(id, Option.none())).pipe(
          Effect.flatMap(revoke(id)),
          Effect.catchTag("DesktopFailed", failWith("Couldn’t access your saved login. Try again.")),
        ),
      connect: (id) => Effect.map(connectClient(id), (client) => connectionOf(id, client)),
    };
  }),
);
