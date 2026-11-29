import { Effect, Option } from "effect";
import { findCommand } from "#adapters/executable.ts";
import { isNewer } from "#adapters/version.ts";
import { type AppServer, startAppServer } from "./app-server.ts";

const ENFORCES_PERMISSIONS_SINCE = "0.155.0";

const NO_FILE_ACCESS = "starlight-no-file-access";

const DISABLED_FEATURES = [
  "apps",
  "browser_use",
  "computer_use",
  "goals",
  "hooks",
  "image_generation_animation",
  "in_app_browser",
  "multi_agent",
  "realtime_conversation",
  "remote_plugin",
  "skill_search",
  "sleep_tool",
  "unified_exec",
  "unified_exec_tty",
  "view_image",
];

const off = (keys: ReadonlyArray<string>) => Object.fromEntries(keys.map((key) => [key, false]));

export const findExecutable = findCommand("codex", [".local/bin/codex"]);

export interface Connection {
  readonly server: AppServer;
  readonly home: string | null;
  readonly isolation: Record<string, unknown>;
  readonly permissions: string | null;
  readonly plugins: ReadonlyArray<string>;
  readonly threads: Map<string, string>;
  readonly stopping: Map<string, Promise<void>>;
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
  const permissions = isNewer(ENFORCES_PERMISSIONS_SINCE, version) ? null : NO_FILE_ACCESS;
  const { config } = await server.request("config/read", { cwd: workingDirectory });
  return {
    server,
    home,
    permissions,
    isolation: {
      notify: [],
      web_search: "disabled",
      project_doc_max_bytes: 0,
      developer_instructions: "",
      ...off([
        "skills.include_instructions",
        ...DISABLED_FEATURES.map((feature) => `features.${feature}`),
        ...Object.keys(config.mcp_servers ?? {}).map((name) => `mcp_servers.${name}.enabled`),
      ]),
    },
    plugins: Object.keys(config.plugins ?? {}),
    threads: new Map(),
    stopping: new Map(),
    endedTurns: new Set(),
  };
};

const open = async (workingDirectory: string) => {
  const executable = await Effect.runPromise(findExecutable);
  if (Option.isNone(executable)) throw new Error("Codex isn't installed.");
  const server = startAppServer(executable.value);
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
  let current: Promise<Connection> | undefined;
  const connect = async (): Promise<Connection> => {
    current ??= open(workingDirectory);
    const pending = current;
    const connection = await pending.catch((error: unknown) => {
      if (current === pending) current = undefined;
      throw error;
    });
    if (connection.server.alive) return connection;
    if (current === pending) current = undefined;
    return (current ??= open(workingDirectory));
  };
  const connectAfterStopping = async (threadId: string) => {
    const { stopping } = await connect();
    await stopping.get(threadId);
    return connect();
  };
  const whenStopped = async (threadId: string) => {
    const connection = await current?.catch(() => undefined);
    await connection?.stopping.get(threadId);
  };
  const retire = () => {
    const retired = current;
    current = undefined;
    void retired?.then(
      ({ server }) => server.retire(),
      () => {},
    );
  };
  return { connect, connectAfterStopping, whenStopped, retire };
};
