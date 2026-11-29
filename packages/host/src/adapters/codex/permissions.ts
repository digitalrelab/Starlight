import { dirname } from "node:path";
import type { AgentWorkspace } from "@starlight/core";
import { Option } from "effect";
import { CODING_INSTRUCTIONS, instructionsFor } from "#adapters/agent.ts";
import type { Connection } from "./connection.ts";

const READ_ONLY = { sandbox: "read-only", sandboxPolicy: { type: "readOnly", networkAccess: false } };
const FULL_ACCESS = { sandbox: "danger-full-access", sandboxPolicy: { type: "dangerFullAccess" } };

const SANDBOX_INSTRUCTIONS =
  "If your commands run in a read-only sandbox without network access, the user can allow any command to run outside it. When a command in that sandbox needs to change files or use the network, run it with sandbox_permissions set to require_escalated, so Starlight asks the user. Do this the first time, without trying the sandbox first. Never say that the sandbox stops you from doing something before you've asked this way.";

const ROLE_INSTRUCTIONS = "These instructions replace any earlier ones about your role.";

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
  return {
    ...limits,
    profile: permissions,
    instructions: `${instructionsFor(Option.none())} ${ROLE_INSTRUCTIONS}`,
    setup: "",
  };
};

const workingIn = (connection: Connection, workspace: AgentWorkspace, codingPrompt: string | null) => {
  const { directory, folders, unrestricted } = workspace;
  const { sandbox, sandboxPolicy } = unrestricted ? FULL_ACCESS : READ_ONLY;
  const role =
    codingPrompt === null
      ? instructionsFor(Option.some(workspace))
      : `${codingPrompt}\n\n${CODING_INSTRUCTIONS}`;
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
    instructions: `${role} ${ROLE_INSTRUCTIONS} ${SANDBOX_INSTRUCTIONS}`,
    setup: JSON.stringify([folders, unrestricted, role]),
  };
};

export const permissionsFor = (
  connection: Connection,
  workingDirectory: string,
  workspace: Option.Option<AgentWorkspace>,
  codingPrompt: string | null,
) =>
  Option.match(workspace, {
    onNone: () => lockedDown(connection, workingDirectory),
    onSome: (found) => workingIn(connection, found, codingPrompt),
  });

export type Permissions = ReturnType<typeof permissionsFor>;
