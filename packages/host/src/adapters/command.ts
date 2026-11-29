import { execFile, spawn } from "node:child_process";
import { Effect } from "effect";
import { makeStop } from "./stop-process.ts";

const STDERR_TAIL = 4096;

export const COMMAND_TIMEOUT_MS = 10_000;

interface OutputLimits {
  readonly timeout: number;
  readonly maxBuffer?: number;
}

const execute = (
  file: string,
  args: ReadonlyArray<string>,
  { timeout, ...limits }: OutputLimits,
  settle: (error: Error | null, stdout: string, stderr: string) => Effect.Effect<string, Error>,
) =>
  Effect.callback<string, Error>((resume) => {
    const child = execFile(file, args, limits, (...result) => {
      clearTimeout(timer);
      resume(settle(...result));
    });
    const stopChild = makeStop(child);
    const stop = () => {
      child.stdout?.destroy();
      child.stderr?.destroy();
      void stopChild();
    };
    const timer = setTimeout(stop, timeout);
    return Effect.sync(() => {
      clearTimeout(timer);
      stop();
    });
  });

const lastLine = (text: string) => text.trim().split("\n").at(-1)?.trim() ?? "";

export const output = (file: string, args: ReadonlyArray<string>) =>
  execute(file, args, { timeout: COMMAND_TIMEOUT_MS }, (error, stdout) =>
    error && !stdout ? Effect.fail(error) : Effect.succeed(stdout.trim()),
  );

export const completeOutput = (file: string, args: ReadonlyArray<string>, limits: OutputLimits) =>
  execute(file, args, limits, (error, stdout, stderr) =>
    error ? Effect.fail(new Error(lastLine(stderr))) : Effect.succeed(stdout),
  );

export interface Command {
  readonly file: string;
  readonly args: ReadonlyArray<string>;
  readonly env?: Readonly<Record<string, string>> | undefined;
  readonly onStderr?: (stderr: string) => void;
}

export const runCommand = ({ file, args, env, onStderr }: Command, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const spawned = spawn(file, args, {
      env: { ...process.env, ...env },
      stdio: ["ignore", "ignore", "pipe"],
      detached: true,
    });
    const stopGroup = makeStop(spawned, { group: true });
    const stop = () => void stopGroup();
    signal.addEventListener("abort", stop);
    process.once("exit", stop);
    let stderr = "";
    spawned.stderr.setEncoding("utf8").on("data", (chunk: string) => {
      stderr = (stderr + chunk).slice(-STDERR_TAIL);
      onStderr?.(stderr);
    });
    spawned.on("error", reject);
    spawned.on("close", (code, killedBy) => {
      process.off("exit", stop);
      signal.removeEventListener("abort", stop);
      if (code === 0) return resolve();
      reject(new Error(lastLine(stderr) || `${file} exited with ${killedBy ?? `code ${code}`}.`));
    });
  });
