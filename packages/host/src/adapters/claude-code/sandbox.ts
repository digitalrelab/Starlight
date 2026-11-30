import { mkdtemp, realpath, rm } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import type { Options } from "@anthropic-ai/claude-agent-sdk";
import type { AgentWorkspace } from "@starlight/core";
import { Option } from "effect";

const TEMPORARY_FOLDERS = "/private/tmp";
const PERSONAL_FOLDERS = [homedir(), "/Volumes"];
const KEYCHAINS = join(homedir(), "Library/Keychains");
const GIT_SETTINGS = [".gitconfig", ".config/git/config", ".config/git/ignore", ".config/git/attributes"];
const HIDEABLE_VARIABLE = /^[A-Za-z_][A-Za-z0-9_]*$/;
const SHARED_VARIABLES = new Set([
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

export const isSandboxed = (workspace: Option.Option<AgentWorkspace>) =>
  Option.exists(workspace, ({ unrestricted }) => !unrestricted);

const withTarget = (path: string) =>
  realpath(path).then(
    (target) => [path, target],
    () => [path],
  );

export const openSandbox = async ({ folders, gitDirectories }: AgentWorkspace) => {
  const project = [...folders, ...gitDirectories];
  const gitSettings = await Promise.all(GIT_SETTINGS.map((path) => withTarget(join(homedir(), path))));
  const variables = Object.entries(process.env).filter(([name]) => HIDEABLE_VARIABLE.test(name));
  const temporary = await mkdtemp(join(TEMPORARY_FOLDERS, "starlight-"));
  return {
    options: {
      env: { ...Object.fromEntries(variables), CLAUDE_CODE_TMPDIR: temporary },
      sandbox: {
        enabled: true,
        failIfUnavailable: true,
        autoAllowBashIfSandboxed: true,
        network: { allowedDomains: [], strictAllowlist: true },
        filesystem: {
          denyRead: [...PERSONAL_FOLDERS, TEMPORARY_FOLDERS],
          allowRead: [...project, ...gitSettings.flat(), temporary],
          denyWrite: [...PERSONAL_FOLDERS, ...project],
        },
        credentials: {
          files: [{ path: KEYCHAINS, mode: "deny" }],
          envVars: variables
            .filter(([name]) => !SHARED_VARIABLES.has(name))
            .map(([name]) => ({ name, mode: "deny" as const })),
        },
      },
    } satisfies Options,
    remove: () => rm(temporary, { recursive: true, force: true }),
  };
};
