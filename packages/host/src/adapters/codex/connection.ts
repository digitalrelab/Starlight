import { dirname } from "node:path";
import type { AgentWorkspace } from "@starlight/core";
import { Effect, Option } from "effect";
import { findCommand } from "#adapters/executable.ts";
import { type AppServer, startAppServer } from "./app-server.ts";

const DISABLED_FEATURES = [
  "apps",
  "browser_use",
  "computer_use",
  "goals",
  "hooks",
  "image_generation",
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
  readonly isolation: Record<string, unknown>;
  readonly plugins: ReadonlyArray<string>;
  readonly threads: Map<string, string>;
  readonly endedTurns: Set<string>;
}

const handshake = async (server: AppServer, workingDirectory: string): Promise<Connection> => {
  await server.initialize();
  const { config } = await server.request("config/read", { cwd: workingDirectory });
  return {
    server,
    isolation: {
      notify: [],
      web_search: "disabled",
      project_doc_max_bytes: 0,
      ...off([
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

const withParents = (folder: string): ReadonlyArray<string> =>
  dirname(folder) === folder ? [folder] : [folder, ...withParents(dirname(folder))];

export const configFor = ({ isolation }: Connection, workspace: Option.Option<AgentWorkspace>) =>
  Option.match(workspace, {
    onNone: () => ({ ...isolation, "features.shell_tool": false }),
    onSome: ({ folders }) => ({
      ...isolation,
      "features.shell_tool": true,
      projects: Object.fromEntries(
        folders.flatMap(withParents).map((folder) => [folder, { trust_level: "untrusted" }]),
      ),
    }),
  });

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
