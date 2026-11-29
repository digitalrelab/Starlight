import { dirname } from "node:path";
import type { AgentWorkspace } from "@starlight/core";
import { Option } from "effect";
import { instructionsFor, setupKey } from "#adapters/agent.ts";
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
  return permissions === null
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
};

const workingIn = (
  { isolation, permissions }: Connection,
  { directory, folders, unrestricted }: AgentWorkspace,
) => {
  const shared = { cwd: directory, runtimeWorkspaceRoots: folders, approvalPolicy: "untrusted" };
  return {
    thread: {
      ...shared,
      sandbox: unrestricted ? "danger-full-access" : "read-only",
      config: {
        ...isolation,
        "features.shell_tool": true,
        ...(unrestricted && permissions !== null ? {} : NO_IMAGES),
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
  };
};

export const permissionsFor = (
  connection: Connection,
  workingDirectory: string,
  workspace: Option.Option<AgentWorkspace>,
) => {
  const unrestricted = Option.exists(workspace, (found) => found.unrestricted);
  const limited = Option.isSome(workspace) && !unrestricted && connection.permissions !== null;
  return {
    ...(Option.isSome(workspace)
      ? workingIn(connection, workspace.value)
      : lockedDown(connection, workingDirectory)),
    profile: Option.isNone(workspace) ? connection.permissions : null,
    instructions: [instructionsFor(workspace), ...(limited ? [NO_IMAGES_INSTRUCTIONS] : [])].join(" "),
    setup: `${setupKey(workspace)}${unrestricted}`,
  };
};
