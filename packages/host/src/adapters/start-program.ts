import { type ChildProcessByStdio, spawn } from "node:child_process";
import type { Readable } from "node:stream";
import { setTimeout } from "node:timers/promises";
import type { CommandLimits, ShellCommand } from "@starlight/core";
import { Effect, Record, Redacted } from "effect";
import type { Environment } from "./command.ts";
import { loginEnv } from "./executable.ts";
import {
  type Invocation,
  type ProcessTree,
  type SpawnRoot,
  UnsupportedPlatform,
} from "./process-tree/process-trees.ts";

const OUTPUT_LIMIT = 30_000;
const CLOSE_TIMEOUT_MS = 2000;

export const NOT_STARTED = "The command couldn't start. Check that its folder exists.";

export const startError = (error: unknown) =>
  error instanceof UnsupportedPlatform ? error : new Error(NOT_STARTED);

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

export interface Program extends Invocation, Pick<CommandLimits, "directory"> {
  readonly env: Environment;
}

type Root = ChildProcessByStdio<null, Readable, Readable>;

const endOf = (root: Root) => {
  const closed = new Promise<void>((resolve) => root.once("close", () => resolve()));
  return new Promise<string | null>((resolve) => {
    root.once("error", () => resolve(NOT_STARTED));
    root.once("exit", async (code, signal) => {
      await Promise.race([closed, setTimeout(CLOSE_TIMEOUT_MS)]);
      resolve(failureOf(code, signal));
    });
  });
};

export const startProgram = <Tree extends ProcessTree<Root>>(
  { file, args, directory, env }: Program,
  start: (invocation: Invocation, spawnRoot: SpawnRoot<Root>) => Tree,
) => {
  const tree = start({ file, args }, (invocation) =>
    spawn(invocation.file, invocation.args, {
      cwd: directory,
      env: { ...process.env, ...env },
      stdio: ["ignore", "pipe", "pipe"],
      detached: invocation.detached,
    }),
  );
  return { ...tree, ended: endOf(tree.root) };
};
