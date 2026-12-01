import { delimiter, isAbsolute } from "node:path";
import { CommandShell, type ShellCommand } from "@starlight/core";
import { Effect, Exit, Layer, Option, Record, Redacted } from "effect";
import { type Environment, output } from "./command.ts";
import { HOME_BIN } from "./home-bin.ts";
import type { Invocation } from "./process-tree/process-trees.ts";

const NAME = "zsh";
const SHELL = `/bin/${NAME}`;
const RUN_WITHOUT_STARTUP_FILES = "-fc";
const MERGE_OUTPUT = `exec ${SHELL} ${RUN_WITHOUT_STARTUP_FILES} "$0" 2>&1`;
const AGENT_PATH_TIMEOUT = "5 seconds";
const AGENT_PATH_TTL = "5 minutes";
const AGENT_PATH_RETRY_DELAY = "1 minute";

const invoke = (...args: ReadonlyArray<string>): Invocation => ({
  file: SHELL,
  args: [RUN_WITHOUT_STARTUP_FILES, ...args],
});

export const inShell = (command: string) => invoke(command);

export const inShellWithMergedOutput = (command: string) => invoke(MERGE_OUTPUT, command);

const readFromLoginShell = (command: string) =>
  output(process.env["SHELL"] ?? SHELL, ["-ilc", command]).pipe(
    Effect.map((stdout) => Option.fromNullishOr(stdout.split("\n").at(-1)).pipe(Option.filter(isAbsolute))),
    Effect.orElseSucceed(() => Option.none<string>()),
  );

export const findInLoginShell = (name: string) => readFromLoginShell(`command -v ${name}`);

const loginPath = readFromLoginShell("printenv PATH");

const pathEnv = (path: Option.Option<string>): Environment =>
  Option.isSome(path) ? { PATH: `${path.value}${delimiter}${HOME_BIN}` } : {};

export const loginEnv = Effect.map(loginPath, pathEnv);

const agentPath = loginPath.pipe(
  Effect.timeoutOrElse({ duration: AGENT_PATH_TIMEOUT, orElse: () => Effect.succeedNone }),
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
  name: NAME,
  readVariable: (name) => `"$${name}"`,
});
