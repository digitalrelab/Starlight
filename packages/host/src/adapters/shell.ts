import { delimiter, isAbsolute } from "node:path";
import { CommandShell, type ShellCommand } from "@starlight/core";
import { Duration, Effect, Exit, Layer, Option, Record, Redacted } from "effect";
import { type Environment, output } from "./command.ts";
import { HOME_BIN } from "./home-bin.ts";
import type { Invocation } from "./process-tree/process-trees.ts";

const NAME = "zsh";
const SHELL = `/bin/${NAME}`;
const RUN_WITHOUT_STARTUP_FILES = "-fc";
const AGENT_ENV_TIMEOUT = "5 seconds";
const AGENT_ENV_TTL = "5 minutes";
const MERGE_OUTPUT = `exec ${SHELL} ${RUN_WITHOUT_STARTUP_FILES} "$0" 2>&1`;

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

export const loginEnv = Effect.map(readFromLoginShell("printenv PATH"), (path): Environment =>
  Option.isSome(path) ? { PATH: `${path.value}${delimiter}${HOME_BIN}` } : {},
);

export const agentEnv = loginEnv.pipe(
  Effect.timeoutOrElse({
    duration: AGENT_ENV_TIMEOUT,
    orElse: () => Effect.succeed<Environment>({}),
  }),
  Effect.cachedWithTTL((exit: Exit.Exit<Environment>) =>
    Exit.isSuccess(exit) && "PATH" in exit.value ? AGENT_ENV_TTL : Duration.zero,
  ),
  Effect.runSync,
);

export const commandEnv = (env: ShellCommand["env"]) =>
  Effect.map(loginEnv, (login): Environment => ({ ...login, ...Record.map(env, Redacted.value) }));

export const CommandShellLive = Layer.succeed(CommandShell)({
  name: NAME,
  readVariable: (name) => `"$${name}"`,
});
