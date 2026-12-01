import { rmSync } from "node:fs";
import { mkdtemp, realpath, rm } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import type { Options } from "@anthropic-ai/claude-agent-sdk";
import type { AgentWorkspace } from "@starlight/core";
import { Option } from "effect";
import { sandboxedCommandOf } from "./actions.ts";
import { trackStagingFolders } from "./staging-folders.ts";

const INSTRUCTIONS =
  "Starlight has no /sandbox command or sandbox settings, so never suggest them to the user.";

const SHARED_TEMPORARY_FOLDER = "/private/tmp";
const PERSONAL_FOLDERS = [homedir(), "/Volumes"];
const KEYCHAINS = join(homedir(), "Library/Keychains");
const GIT_SETTINGS = [".gitconfig", ".config/git/config", ".config/git/ignore", ".config/git/attributes"];
const HIDEABLE_VARIABLE = /^[A-Za-z_][A-Za-z0-9_]*$/;
const VISIBLE_VARIABLES = new Set([
  "HOME",
  "LANG",
  "LC_ALL",
  "LC_CTYPE",
  "LOGNAME",
  "PATH",
  "SHELL",
  "TERM",
  "TMPDIR",
  "TZ",
  "USER",
]);

const withTarget = (path: string) =>
  realpath(path).then(
    (target) => [path, target],
    () => [path],
  );

export const openSandbox = async (workspace: AgentWorkspace, env: NodeJS.ProcessEnv) => {
  const project = [...workspace.folders, ...workspace.gitDirectories];
  const stagingFolders = trackStagingFolders(workspace);
  const gitSettings = await Promise.all(GIT_SETTINGS.map((path) => withTarget(join(homedir(), path))));
  const variables = Object.entries(env).filter(([name]) => HIDEABLE_VARIABLE.test(name));
  const temporary = await mkdtemp(join(SHARED_TEMPORARY_FOLDER, "starlight-"));
  const removeOnExit = () => {
    stagingFolders.remove();
    try {
      rmSync(temporary, { recursive: true, force: true });
    } catch {}
  };
  process.once("exit", removeOnExit);
  return {
    options: {
      env: { ...Object.fromEntries(variables), CLAUDE_CODE_TMPDIR: temporary },
      sandbox: {
        enabled: true,
        failIfUnavailable: true,
        autoAllowBashIfSandboxed: true,
        network: { allowedDomains: [], strictAllowlist: true },
        filesystem: {
          denyRead: [...PERSONAL_FOLDERS, SHARED_TEMPORARY_FOLDER],
          allowRead: [...project, ...gitSettings.flat(), temporary],
          denyWrite: [...PERSONAL_FOLDERS, ...project],
        },
        credentials: {
          files: [{ path: KEYCHAINS, mode: "deny" }],
          envVars: variables
            .filter(([name]) => !VISIBLE_VARIABLES.has(name))
            .map(([name]) => ({ name, mode: "deny" as const })),
        },
      },
    } satisfies Options,
    instructions: [INSTRUCTIONS],
    sandboxedCommandOf: (...call: Parameters<typeof sandboxedCommandOf>) => {
      const command = sandboxedCommandOf(...call);
      if (Option.isSome(command)) stagingFolders.onCommand(command.value.directory);
      return command;
    },
    close: () => {
      stagingFolders.remove();
      return rm(temporary, { recursive: true, force: true })
        .catch(() => {})
        .finally(() => process.off("exit", removeOnExit));
    },
  };
};
