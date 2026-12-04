import { Effect, Option } from "effect";
import { findCommand } from "#adapters/executable.ts";
import { agentEnv } from "#adapters/shell.ts";
import { requireVersion } from "#adapters/version.ts";
import { type AppServer, startAppServer } from "./app-server.ts";

const OLDEST_VERSION = "0.172.0";

const DISABLED_FEATURES = [
  "apps",
  "browser_use",
  "computer_use",
  "goals",
  "hooks",
  "image_generation_animation",
  "in_app_browser",
  "multi_agent_v2",
  "realtime_conversation",
  "remote_plugin",
  "skill_search",
  "sleep_tool",
  "unified_exec",
  "unified_exec_tty",
  "view_image",
];

const off = (keys: ReadonlyArray<string>) => Object.fromEntries(keys.map((key) => [key, false]));

export const findExecutable = findCommand("codex");

export interface Connection {
  readonly server: AppServer;
  readonly home: string;
  readonly isolation: Record<string, unknown>;
  readonly plugins: ReadonlyArray<string>;
  readonly threads: Map<string, string>;
  readonly endedTurns: Set<string>;
}

export const perConnection = <A>(load: (connection: Connection) => Promise<A>) => {
  const loads = new WeakMap<Connection, Promise<A>>();
  return (connection: Connection) => {
    const known = loads.get(connection);
    if (known) return known;
    const loading = load(connection);
    loads.set(connection, loading);
    void loading.catch(() => loads.delete(connection));
    return loading;
  };
};

const handshake = async (server: AppServer, workingDirectory: string): Promise<Connection> => {
  const { version, home } = await server.initialize();
  requireVersion("Codex", version, OLDEST_VERSION);
  const { config } = await server.request("config/read", { cwd: workingDirectory });
  return {
    server,
    home,
    isolation: {
      notify: [],
      web_search: "cached",
      project_doc_max_bytes: 0,
      developer_instructions: "",
      "features.default_mode_request_user_input": true,
      ...off([
        "agents.enabled",
        "skills.include_instructions",
        ...DISABLED_FEATURES.map((feature) => `features.${feature}`),
        ...Object.keys(config.mcp_servers ?? {}).map((name) => `mcp_servers.${name}.enabled`),
      ]),
    },
    plugins: Object.keys(config.plugins ?? {}),
    threads: new Map(),
    endedTurns: new Set(),
  };
};

const open = async (workingDirectory: string) => {
  const executable = await Effect.runPromise(findExecutable);
  if (Option.isNone(executable)) throw new Error("Codex isn't installed.");
  const server = startAppServer(executable.value, await Effect.runPromise(agentEnv));
  try {
    const connection = handshake(server, workingDirectory);
    void server.stopIfStuck(connection);
    return await connection;
  } catch (error) {
    server.retire();
    throw error;
  }
};

export const makeConnector = (workingDirectory: string) => {
  const serverByThread = new Map<string, AppServer>();
  const stopping = new Map<string, Promise<void>>();
  let current: Promise<Connection> | undefined;

  const connect = async (): Promise<Connection> => {
    current ??= open(workingDirectory);
    const pending = current;
    const connection = await pending.catch((error: unknown) => {
      if (current === pending) current = undefined;
      throw error;
    });
    if (connection.server.alive) {
      connection.server.touch();
      return connection;
    }
    if (current === pending) current = undefined;
    return connect();
  };

  const assign = (threadId: string, { server }: Connection) => {
    serverByThread.set(threadId, server);
  };

  const unassign = (threadId: string) => {
    serverByThread.delete(threadId);
  };

  const ensureStopped = async (threadId: string) => {
    await stopping.get(threadId);
    const server = serverByThread.get(threadId);
    if (!server || server.alive) return;
    await server.confirmStopped();
    if (serverByThread.get(threadId) === server) serverByThread.delete(threadId);
  };

  const connectTo = async (threadId: string): Promise<Connection> => {
    await ensureStopped(threadId);
    const connection = await connect();
    if (serverByThread.get(threadId)?.alive === false) return connectTo(threadId);
    assign(threadId, connection);
    return connection;
  };

  const trackStopping = ({ server }: Connection, threadId: string | undefined, work: Promise<unknown>) => {
    void server.stopIfStuck(work);
    if (threadId === undefined) return;
    const stopped = Promise.allSettled([work]).then(() => {
      if (stopping.get(threadId) === stopped) stopping.delete(threadId);
    });
    stopping.set(threadId, stopped);
  };

  const retire = () => {
    const retired = current;
    current = undefined;
    void retired?.then(
      ({ server }) => server.retire(),
      () => {},
    );
  };

  const running = async () => {
    const connection = await current?.catch(() => undefined);
    return connection?.server.alive ? connection : undefined;
  };

  return { connect, connectTo, running, assign, unassign, ensureStopped, trackStopping, retire };
};

export type Connector = ReturnType<typeof makeConnector>;
