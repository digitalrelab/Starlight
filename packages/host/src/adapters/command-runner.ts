import { spawn } from "node:child_process";
import type { Readable } from "node:stream";
import { setTimeout } from "node:timers/promises";
import { type CommandLimits, CommandRunner } from "@starlight/core";
import { Effect, Layer, Record, Redacted } from "effect";
import type { Environment } from "./command.ts";
import { loginEnv } from "./executable.ts";
import { makeStop } from "./stop-process.ts";

const OUTPUT_LIMIT = 30_000;
export const CLOSE_TIMEOUT_MS = 2000;

export const NOT_STARTED = "The command couldn't start. Check that its folder exists.";
const TIMED_OUT = "The command didn't finish in time, so Starlight stopped it.";

export const shellArgs = (command: string) => ["-fc", command];

export const keepEnd = (...streams: ReadonlyArray<Readable>) => {
  let text = "";
  let startCut = false;
  for (const stream of streams) {
    stream.setEncoding("utf8").on("data", (chunk: string) => {
      text += chunk;
      if (text.length <= OUTPUT_LIMIT) return;
      text = text.slice(-OUTPUT_LIMIT);
      startCut = true;
    });
  }
  return () => ({ text, startCut, endCut: streams.some((stream) => !stream.readableEnded) });
};

export const failureOf = (code: number | null, signal: NodeJS.Signals | null) => {
  if (code === 0) return null;
  return signal ? `The command was stopped by ${signal}.` : `The command exited with code ${code}.`;
};

interface Process extends CommandLimits {
  readonly file: string;
  readonly args: ReadonlyArray<string>;
  readonly env: Environment;
}

const start = ({ file, args, directory, env }: Process) => {
  const child = spawn(file, args, {
    cwd: directory,
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  const stop = makeStop(child, { group: true });
  const stdout = keepEnd(child.stdout);
  const stderr = keepEnd(child.stderr);
  const closed = new Promise<void>((resolve) => child.once("close", () => resolve()));
  const ended = new Promise<string | null>((resolve) => {
    child.once("error", () => resolve(NOT_STARTED));
    child.once("exit", async (code, signal) => {
      await Promise.race([closed, setTimeout(CLOSE_TIMEOUT_MS)]);
      resolve(failureOf(code, signal));
    });
  });
  return { ended, output: () => ({ stdout: stdout(), stderr: stderr() }), stop };
};

export const runProcess = (options: Process) =>
  Effect.acquireUseRelease(
    Effect.try({ try: () => start(options), catch: () => new Error(NOT_STARTED) }),
    ({ ended, output }) =>
      Effect.promise(() => ended).pipe(
        Effect.timeoutOrElse({ duration: options.timeout, orElse: () => Effect.succeed(TIMED_OUT) }),
        Effect.map((failure) => ({ failure, ...output() })),
      ),
    ({ stop }) => Effect.promise(() => stop()),
  );

export const CommandRunnerLive = Layer.succeed(CommandRunner)({
  run: ({ command, env, ...limits }) =>
    Effect.flatMap(loginEnv, (login) =>
      runProcess({
        ...limits,
        file: "/bin/zsh",
        args: shellArgs(command),
        env: { ...login, ...Record.map(env, Redacted.value) },
      }),
    ),
});
