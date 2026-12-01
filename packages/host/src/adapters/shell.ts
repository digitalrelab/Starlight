import type { ExecFileException } from "node:child_process";
import { basename, delimiter, isAbsolute } from "node:path";
import { CommandShell, type ShellCommand } from "@starlight/core";
import { Effect, Exit, Layer, Option, Record, Redacted } from "effect";
import { openLog } from "#log-file.ts";
import { requireEnv } from "#require-env.ts";
import { type Environment, output } from "./command.ts";
import { HOME_BIN } from "./home-bin.ts";
import type { Invocation } from "./process-tree/process-trees.ts";

const NAME = "zsh";
const SHELL = `/bin/${NAME}`;
const LOGIN_SHELL = process.env["SHELL"] ?? SHELL;
const RUN_WITHOUT_STARTUP_FILES = "-fc";
const MERGE_OUTPUT = `exec ${SHELL} ${RUN_WITHOUT_STARTUP_FILES} "$0" 2>&1`;
const LOOKUP_TIMEOUT = "10 seconds";
const AGENT_PATH_TIMEOUT = "5 seconds";
const AGENT_PATH_TTL = "5 minutes";
const AGENT_PATH_RETRY_DELAY = "1 minute";

const log = openLog(requireEnv("STARLIGHT_LOGS_PATH"), "shell");

const invoke = (...args: ReadonlyArray<string>): Invocation => ({
  file: SHELL,
  args: [RUN_WITHOUT_STARTUP_FILES, ...args],
});

export const inShell = (command: string) => invoke(command);

export const inShellWithMergedOutput = (command: string) => invoke(MERGE_OUTPUT, command);

const withoutOutput = ({ signal, code }: ExecFileException) =>
  new Error(`The shell failed with ${signal ? `signal ${signal}` : `code ${code}`}.`);

const readFromLoginShell = (command: string, timeout: `${number} seconds`) =>
  output(LOGIN_SHELL, ["-ilc", command]).pipe(
    Effect.mapError(withoutOutput),
    Effect.map((stdout) => stdout.split("\n").at(-1) ?? ""),
    Effect.filterOrFail(isAbsolute, () => new Error("The shell's last line wasn't an absolute path.")),
    Effect.timeoutOrElse({
      duration: timeout,
      orElse: () => Effect.fail(new Error(`The shell didn't finish within ${timeout}.`)),
    }),
  );

export const findInLoginShell = (name: string) =>
  Effect.option(readFromLoginShell(`command -v ${name}`, LOOKUP_TIMEOUT));

const readLoginPath = (timeout: `${number} seconds`) =>
  readFromLoginShell("printenv PATH", timeout).pipe(
    Effect.tapError((error) =>
      Effect.sync(() => log(`Couldn't read PATH from ${basename(LOGIN_SHELL)}`, error)),
    ),
    Effect.option,
  );

const pathEnv = (path: Option.Option<string>): Environment =>
  Option.isSome(path) ? { PATH: `${path.value}${delimiter}${HOME_BIN}` } : {};

export const loginEnv = Effect.map(readLoginPath(LOOKUP_TIMEOUT), pathEnv);

const agentPath = readLoginPath(AGENT_PATH_TIMEOUT).pipe(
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
