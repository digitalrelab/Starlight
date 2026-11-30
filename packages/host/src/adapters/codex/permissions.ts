import { dirname } from "node:path";
import type { AgentWorkspace } from "@starlight/core";
import { Option } from "effect";
import type { Connection } from "./connection.ts";
import type { Reply } from "./protocol.ts";

const FILE_ACCESS_NOT_BLOCKED =
  "Starlight couldn't block Codex's access to your files, so it didn't send your message.";

const READ_ONLY = { sandbox: "read-only", sandboxPolicy: { type: "readOnly", networkAccess: false } };
const FULL_ACCESS = { sandbox: "danger-full-access", sandboxPolicy: { type: "dangerFullAccess" } };

const withParents = (folder: string): ReadonlyArray<string> =>
  dirname(folder) === folder ? [folder] : [folder, ...withParents(dirname(folder))];

const configOf = ({ isolation, permissions }: Connection, runsCommands: boolean) => ({
  ...isolation,
  ...(permissions === null ? { "features.image_generation": false } : {}),
  "features.shell_tool": runsCommands,
});

const lockedDown = (connection: Connection, directory: string) => {
  const { permissions } = connection;
  const shared = { cwd: directory, runtimeWorkspaceRoots: [directory], approvalPolicy: "never" };
  const config = configOf(connection, false);
  const limits =
    permissions === null
      ? {
          thread: { ...shared, sandbox: READ_ONLY.sandbox, config },
          turn: { ...shared, sandboxPolicy: READ_ONLY.sandboxPolicy, environments: [] },
        }
      : {
          thread: {
            ...shared,
            permissions,
            config: { ...config, [`permissions.${permissions}`]: { filesystem: { ":root": "deny" } } },
          },
          turn: { ...shared, permissions, environments: [] },
        };
  return { ...limits, profile: permissions, setup: "" };
};

const workingIn = (connection: Connection, workspace: AgentWorkspace) => {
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
        "agents.enabled": false,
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
    setup: JSON.stringify([folders, unrestricted]),
  };
};

export const permissionsFor = (
  connection: Connection,
  workingDirectory: string,
  workspace: Option.Option<AgentWorkspace>,
) =>
  Option.match(workspace, {
    onNone: () => lockedDown(connection, workingDirectory),
    onSome: (found) => workingIn(connection, found),
  });

export const ensureProfile = (profile: string | null, { activePermissionProfile }: Reply<"thread/start">) => {
  if (profile !== null && activePermissionProfile?.id !== profile) throw new Error(FILE_ACCESS_NOT_BLOCKED);
};

export type Permissions = ReturnType<typeof permissionsFor>;
