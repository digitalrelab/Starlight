import { Effect, Option } from "effect";
import { findCommand } from "#adapters/executable.ts";
import { isNewer, parseVersion } from "#adapters/version.ts";
import { type AppServer, startAppServer } from "./app-server.ts";

const AGENTS_SWITCH_VERSION = "0.145.0";

const DISABLED_FEATURES = [
  "apps",
  "browser_use",
  "collaboration_modes",
  "computer_use",
  "goals",
  "hooks",
  "image_generation",
  "in_app_browser",
  "multi_agent",
  "multi_agent_v2",
  "realtime_conversation",
  "remote_plugin",
  "shell_tool",
  "skill_search",
  "sleep_tool",
  "view_image",
];

const off = (keys: ReadonlyArray<string>) => Object.fromEntries(keys.map((key) => [key, false]));

export const findExecutable = findCommand("codex", [".local/bin/codex"]);

export interface Connection {
  readonly server: AppServer;
  readonly isolation: Record<string, unknown>;
  readonly plugins: ReadonlyArray<string>;
  readonly threads: Set<string>;
  readonly endedTurns: Set<string>;
}

const handshake = async (server: AppServer, workingDirectory: string): Promise<Connection> => {
  const { userAgent } = await server.initialize();
  const hasAgentsSwitch = !isNewer(AGENTS_SWITCH_VERSION, parseVersion(userAgent));
  const { config } = await server.request("config/read", { cwd: workingDirectory });
  return {
    server,
    isolation: {
      notify: [],
      web_search: "disabled",
      project_doc_max_bytes: 0,
      "skills.include_instructions": false,
      ...(hasAgentsSwitch ? { "agents.enabled": false } : {}),
      ...off(DISABLED_FEATURES.map((feature) => `features.${feature}`)),
      ...off(Object.keys(config.mcp_servers ?? {}).map((name) => `mcp_servers.${name}.enabled`)),
    },
    plugins: Object.keys(config.plugins ?? {}),
    threads: new Set(),
    endedTurns: new Set(),
  };
};

const open = async (workingDirectory: string) => {
  const executable = await Effect.runPromise(findExecutable);
  if (Option.isNone(executable)) throw new Error("Codex isn't installed.");
  const server = startAppServer(executable.value);
  try {
    return await handshake(server, workingDirectory);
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
  const retire = () => {
    const retired = current;
    current = undefined;
    void retired?.then(
      ({ server }) => server.retire(),
      () => {},
    );
  };
  return { connect, retire };
};
