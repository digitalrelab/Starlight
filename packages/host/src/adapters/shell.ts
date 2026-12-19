import { delimiter } from "node:path";
import { CommandShell, type ShellCommand } from "@starlight/core";
import { Effect, Exit, Layer, Option, Record, Redacted } from "effect";
import { byPlatform } from "./by-platform.ts";
import type { Environment } from "./command.ts";
import { HOME_BIN } from "./home-bin.ts";
import { powershell } from "./shells/powershell.ts";
import { zsh } from "./shells/zsh.ts";

const LOGIN_PATH_TIMEOUT = "10 seconds";
const AGENT_PATH_TIMEOUT = "5 seconds";
const AGENT_PATH_TTL = "5 minutes";
const AGENT_PATH_RETRY_DELAY = "1 minute";

const shell = byPlatform({ darwin: zsh, win32: powershell });

export const { invoke: inShell, invokeWithMergedOutput: inShellWithMergedOutput } = shell;

export const loginPath = shell.readPath(LOGIN_PATH_TIMEOUT);

const pathEnv = (path: Option.Option<string>): Environment =>
  Option.isSome(path) ? { PATH: `${path.value}${delimiter}${HOME_BIN}` } : {};

export const loginEnv = Effect.map(loginPath, pathEnv);

const agentPath = shell.readPath(AGENT_PATH_TIMEOUT).pipe(
  Effect.cachedWithTTL((exit: Exit.Exit<Option.Option<string>>) =>
    Exit.isSuccess(exit) && Option.isSome(exit.value) ? AGENT_PATH_TTL : AGENT_PATH_RETRY_DELAY,
  ),
  Effect.runSync,
);

export const agentEnv = Effect.map(agentPath, (path): NodeJS.ProcessEnv => ({
  ...process.env,
  ...pathEnv(path),
}));

export const commandEnv = (env: ShellCommand["env"]) =>
  Effect.map(loginEnv, (login): Environment => ({ ...login, ...Record.map(env, Redacted.value) }));

export const CommandShellLive = Layer.succeed(CommandShell)({
  name: shell.name,
  readVariable: shell.readVariable,
});
