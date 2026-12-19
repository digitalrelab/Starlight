import type { ExecFileException } from "node:child_process";
import { basename, isAbsolute } from "node:path";
import { Effect } from "effect";
import { output } from "#adapters/command.ts";
import { openLog } from "#log-file.ts";
import { requireEnv } from "#require-env.ts";
import type { PlatformShell } from "./platform-shell.ts";

const NAME = "zsh";
const SHELL = `/bin/${NAME}`;
const LOGIN_SHELL = process.env["SHELL"] ?? SHELL;
const RUN_WITHOUT_STARTUP_FILES = "-fc";
const MERGE_OUTPUT = `exec ${SHELL} ${RUN_WITHOUT_STARTUP_FILES} "$0" 2>&1`;

const log = openLog(requireEnv("STARLIGHT_LOGS_PATH"), "shell");

const invoke = (...args: ReadonlyArray<string>) => ({
  file: SHELL,
  args: [RUN_WITHOUT_STARTUP_FILES, ...args],
});

const withoutOutput = ({ signal, code }: ExecFileException) =>
  new Error(`The shell failed with ${signal ? `signal ${signal}` : `code ${code}`}.`);

export const zsh: PlatformShell = {
  name: NAME,
  readVariable: (name) => `"$${name}"`,
  invoke,
  invokeWithMergedOutput: (command) => invoke(MERGE_OUTPUT, command),
  readPath: (timeout) =>
    output(LOGIN_SHELL, ["-ilc", "printenv PATH"]).pipe(
      Effect.mapError(withoutOutput),
      Effect.map((stdout) => stdout.split("\n").at(-1) ?? ""),
      Effect.filterOrFail(isAbsolute, () => new Error("The shell's last line wasn't an absolute path.")),
      Effect.timeoutOrElse({
        duration: timeout,
        orElse: () => Effect.fail(new Error(`The shell didn't finish within ${timeout}.`)),
      }),
      Effect.tapError((error) =>
        Effect.sync(() => log(`Couldn't read PATH from ${basename(LOGIN_SHELL)}`, error)),
      ),
      Effect.option,
    ),
};
