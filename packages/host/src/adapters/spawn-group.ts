import { spawn } from "node:child_process";
import type { Readable } from "node:stream";
import { setTimeout } from "node:timers/promises";
import type { CommandLimits, ShellCommand } from "@starlight/core";
import { Effect, Record, Redacted } from "effect";
import type { Environment } from "./command.ts";
import { loginEnv } from "./executable.ts";

const OUTPUT_LIMIT = 30_000;
const CLOSE_TIMEOUT_MS = 2000;

export const NOT_STARTED = "The command couldn't start. Check that its folder exists.";

export const SHELL = "/bin/zsh";

export const inShell = (command: string, ...args: ReadonlyArray<string>) => ({
  file: SHELL,
  args: ["-fc", command, ...args],
});

export const commandEnv = (env: ShellCommand["env"]) =>
  Effect.map(loginEnv, (login): Environment => ({ ...login, ...Record.map(env, Redacted.value) }));

export const keepEnd = (stream: Readable) => {
  let text = "";
  let startCut = false;
  stream.setEncoding("utf8").on("data", (chunk: string) => {
    text += chunk;
    if (text.length <= OUTPUT_LIMIT) return;
    text = text.slice(-OUTPUT_LIMIT);
    startCut = true;
  });
  return () => ({ text, startCut, endCut: !stream.readableEnded });
};

const failureOf = (code: number | null, signal: NodeJS.Signals | null) => {
  if (code === 0) return null;
  return signal ? `The command was stopped by ${signal}.` : `The command exited with code ${code}.`;
};

export interface Program extends Pick<CommandLimits, "directory"> {
  readonly file: string;
  readonly args: ReadonlyArray<string>;
  readonly env: Environment;
}

export const spawnGroup = ({ file, args, directory, env }: Program) => {
  const child = spawn(file, args, {
    cwd: directory,
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  const closed = new Promise<void>((resolve) => child.once("close", () => resolve()));
  const ended = new Promise<string | null>((resolve) => {
    child.once("error", () => resolve(NOT_STARTED));
    child.once("exit", async (code, signal) => {
      await Promise.race([closed, setTimeout(CLOSE_TIMEOUT_MS)]);
      resolve(failureOf(code, signal));
    });
  });
  return { child, ended };
};
