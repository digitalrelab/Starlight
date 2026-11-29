import { spawn } from "node:child_process";
import type { Readable } from "node:stream";
import { setTimeout } from "node:timers/promises";
import { CommandRunner, type ShellCommand } from "@starlight/core";
import { Effect, Layer, Option, Record, Redacted } from "effect";
import { loginPath } from "./executable.ts";
import { makeStop } from "./stop-process.ts";

const OUTPUT_LIMIT = 30_000;
const TIMEOUT = "10 minutes";
const CLOSE_TIMEOUT_MS = 2000;

const NOT_STARTED = "The command couldn't start. Check that its folder exists.";
const TIMED_OUT = `The command didn't finish in ${TIMEOUT}, so Starlight stopped it.`;

const keepEnd = (stream: Readable) => {
  let text = "";
  let cut = false;
  stream.setEncoding("utf8").on("data", (chunk: string) => {
    text += chunk;
    if (text.length <= OUTPUT_LIMIT) return;
    text = text.slice(-OUTPUT_LIMIT);
    cut = true;
  });
  return () => ({ text, cut });
};

const start = ({ command, directory, env }: ShellCommand, path: Option.Option<string>) => {
  const child = spawn("/bin/zsh", ["-fc", command], {
    cwd: directory,
    env: {
      ...process.env,
      ...(Option.isSome(path) ? { PATH: path.value } : {}),
      ...Record.map(env, Redacted.value),
    },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  const stopGroup = makeStop(child, { group: true });
  const onExit = () => void stopGroup();
  process.once("exit", onExit);
  const stdout = keepEnd(child.stdout);
  const stderr = keepEnd(child.stderr);
  const closed = new Promise<void>((resolve) => child.once("close", () => resolve()));
  const ended = new Promise<string | null>((resolve) => {
    child.once("error", () => resolve(NOT_STARTED));
    child.once("exit", async (code, signal) => {
      await Promise.race([closed, setTimeout(CLOSE_TIMEOUT_MS)]);
      if (code === 0) resolve(null);
      else resolve(`The command ${signal ? `was stopped by ${signal}` : `exited with code ${code}`}.`);
    });
  });
  return {
    ended,
    output: () => ({ stdout: stdout(), stderr: stderr() }),
    stop: async () => {
      process.off("exit", onExit);
      await stopGroup();
    },
  };
};

export const CommandRunnerLive = Layer.succeed(CommandRunner)({
  run: (command) =>
    Effect.flatMap(loginPath, (path) =>
      Effect.acquireUseRelease(
        Effect.try({ try: () => start(command, path), catch: () => new Error(NOT_STARTED) }),
        ({ ended, output }) =>
          Effect.promise(() => ended).pipe(
            Effect.timeoutOrElse({ duration: TIMEOUT, orElse: () => Effect.succeed(TIMED_OUT) }),
            Effect.map((failure) => ({ failure, ...output() })),
          ),
        ({ stop }) => Effect.promise(stop),
      ),
    ),
});
