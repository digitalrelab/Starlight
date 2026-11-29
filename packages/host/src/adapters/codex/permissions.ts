import { dirname } from "node:path";
import type { AgentWorkspace } from "@starlight/core";
import { Option } from "effect";
import { instructionsFor } from "#adapters/agent.ts";
import type { Connection } from "./connection.ts";

const READ_ONLY = { type: "readOnly", networkAccess: false };
const UNRESTRICTED = { type: "dangerFullAccess" };

const NO_IMAGES = { "features.image_generation": false };
const NO_IMAGES_INSTRUCTIONS =
  "You can't generate images with this chat's current access. If the user asks for one, tell them to switch the chat's access to Read only.";

const withParents = (folder: string): ReadonlyArray<string> =>
  dirname(folder) === folder ? [folder] : [folder, ...withParents(dirname(folder))];

const lockedDown = ({ isolation, permissions }: Connection, directory: string) => {
  const shared = { cwd: directory, runtimeWorkspaceRoots: [directory], approvalPolicy: "never" };
  const config = { ...isolation, "features.shell_tool": false };
  const limits =
    permissions === null
      ? {
          thread: { ...shared, sandbox: "read-only", config: { ...config, ...NO_IMAGES } },
          turn: { ...shared, sandboxPolicy: READ_ONLY, environments: [] },
        }
      : {
          thread: {
            ...shared,
            permissions,
            config: { ...config, [`permissions.${permissions}`]: { filesystem: { ":root": "deny" } } },
          },
          turn: { ...shared, permissions, environments: [] },
        };
  return { ...limits, profile: permissions, instructions: instructionsFor(Option.none()), setup: "" };
};

const workingIn = ({ isolation, permissions }: Connection, workspace: AgentWorkspace) => {
  const { directory, folders, unrestricted } = workspace;
  const shared = { cwd: directory, runtimeWorkspaceRoots: folders, approvalPolicy: "untrusted" };
  const supportsImages = permissions !== null;
  const instructions = instructionsFor(Option.some(workspace));
  return {
    thread: {
      ...shared,
      sandbox: unrestricted ? "danger-full-access" : "read-only",
      config: {
        ...isolation,
        ...(unrestricted && supportsImages ? {} : NO_IMAGES),
        "features.shell_tool": true,
        projects: Object.fromEntries(
          folders.flatMap(withParents).map((folder) => [folder, { trust_level: "untrusted" }]),
        ),
      },
    },
    turn: {
      ...shared,
      sandboxPolicy: unrestricted ? UNRESTRICTED : READ_ONLY,
      environments: [{ environmentId: "local", cwd: directory, runtimeWorkspaceRoots: folders }],
    },
    profile: null,
    instructions:
      supportsImages && !unrestricted ? `${instructions} ${NO_IMAGES_INSTRUCTIONS}` : instructions,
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

export type Permissions = ReturnType<typeof permissionsFor>;
