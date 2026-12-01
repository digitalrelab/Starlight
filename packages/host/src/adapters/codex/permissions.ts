import { dirname } from "node:path";
import type { AgentWorkspace } from "@starlight/core";
import { Option } from "effect";
import { MAX_SUBAGENTS } from "#adapters/delegation.ts";
import type { Connection } from "./connection.ts";
import type { Reply } from "./protocol.ts";

const NO_FILE_ACCESS = "starlight-no-file-access";

const FILE_ACCESS_NOT_BLOCKED =
  "Starlight couldn't block Codex's access to your files, so it didn't send your message.";

const READ_ONLY = { sandbox: "read-only", sandboxPolicy: { type: "readOnly", networkAccess: false } };
const FULL_ACCESS = { sandbox: "danger-full-access", sandboxPolicy: { type: "dangerFullAccess" } };

const withParents = (folder: string): ReadonlyArray<string> =>
  dirname(folder) === folder ? [folder] : [folder, ...withParents(dirname(folder))];

const configOf = ({ isolation }: Connection, runsCommands: boolean) => ({
  ...isolation,
  "features.shell_tool": runsCommands,
});

const lockedDown = (connection: Connection, directory: string) => {
  const shared = {
    cwd: directory,
    runtimeWorkspaceRoots: [directory],
    approvalPolicy: "never",
    permissions: NO_FILE_ACCESS,
  };
  return {
    thread: {
      ...shared,
      config: {
        ...configOf(connection, false),
        [`permissions.${NO_FILE_ACCESS}`]: { filesystem: { ":root": "deny" } },
      },
    },
    turn: { ...shared, environments: [] },
    profile: NO_FILE_ACCESS,
    setup: "",
  };
};

const workingIn = (connection: Connection, workspace: AgentWorkspace, delegates: boolean) => {
  const { directory, folders, unrestricted } = workspace;
  const { sandbox, sandboxPolicy } = unrestricted ? FULL_ACCESS : READ_ONLY;
  const shared = {
    cwd: directory,
    runtimeWorkspaceRoots: folders,
    approvalPolicy: unrestricted ? "never" : "on-request",
  };
  return {
    thread: {
      ...shared,
      sandbox,
      config: {
        ...configOf(connection, true),
        "agents.enabled": delegates,
        "agents.max_concurrent_threads_per_session": MAX_SUBAGENTS,
        projects: Object.fromEntries(
          folders.flatMap(withParents).map((folder) => [folder, { trust_level: "untrusted" }]),
        ),
      },
    },
    turn: {
      ...shared,
      sandboxPolicy,
      environments: [{ environmentId: "local", cwd: directory, runtimeWorkspaceRoots: folders }],
    },
    profile: null,
    setup: JSON.stringify([folders, unrestricted, delegates]),
  };
};

export const permissionsFor = (
  connection: Connection,
  workingDirectory: string,
  workspace: Option.Option<AgentWorkspace>,
  delegates = false,
) =>
  Option.match(workspace, {
    onNone: () => lockedDown(connection, workingDirectory),
    onSome: (found) => workingIn(connection, found, delegates),
  });

export const ensureProfile = (profile: string | null, { activePermissionProfile }: Reply<"thread/start">) => {
  if (profile !== null && activePermissionProfile?.id !== profile) throw new Error(FILE_ACCESS_NOT_BLOCKED);
};

export type Permissions = ReturnType<typeof permissionsFor>;
