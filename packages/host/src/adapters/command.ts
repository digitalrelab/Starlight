import { execFile, type ExecFileException, spawn } from "node:child_process";
import { Effect } from "effect";
import { makeStop } from "./stop-process.ts";

const STDERR_TAIL = 4096;
const OUTPUT_OVERFLOW = "ERR_CHILD_PROCESS_STDIO_MAXBUFFER";

export const COMMAND_TIMEOUT_MS = 10_000;

export class OutputTooLong extends Error {}

export interface OutputOptions {
  readonly timeout: number;
  readonly maxBuffer?: number;
  readonly env?: Readonly<Record<string, string>>;
  readonly successCode?: number;
}

const execute = (
  file: string,
  args: ReadonlyArray<string>,
  { timeout, env, ...limits }: OutputOptions,
  settle: (error: ExecFileException | null, stdout: string, stderr: string) => Effect.Effect<string, Error>,
) =>
  Effect.callback<string, Error>((resume) => {
    const child = execFile(file, args, { ...limits, env: { ...process.env, ...env } }, (...result) => {
      clearTimeout(timer);
      resume(settle(...result));
    });
    const stopChild = makeStop(child);
    const stop = () => void stopChild();
    const timer = setTimeout(stop, timeout);
    return Effect.sync(stop);
  });

const lastLine = (text: string) => text.trim().split("\n").at(-1)?.trim() ?? "";

export const output = (file: string, args: ReadonlyArray<string>) =>
  execute(file, args, { timeout: COMMAND_TIMEOUT_MS }, (error, stdout) =>
    error && !stdout ? Effect.fail(error) : Effect.succeed(stdout.trim()),
  );

export const completeOutput = (
  file: string,
  args: ReadonlyArray<string>,
  { successCode, ...options }: OutputOptions,
) =>
  execute(file, args, options, (error, stdout, stderr) => {
    if (!error || (error.code === successCode && stdout !== "")) return Effect.succeed(stdout);
    return Effect.fail(error.code === OUTPUT_OVERFLOW ? new OutputTooLong() : new Error(lastLine(stderr)));
  });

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
    let stopping: Promise<void> | undefined;
    const stop = () => {
      stopping ??= stopGroup();
    };
    signal.addEventListener("abort", stop);
    let stderr = "";
    spawned.stderr.setEncoding("utf8").on("data", (chunk: string) => {
      stderr = (stderr + chunk).slice(-STDERR_TAIL);
      onStderr?.(stderr);
    });
    spawned.on("error", reject);
    spawned.on("close", async (code, killedBy) => {
      signal.removeEventListener("abort", stop);
      await stopping;
      if (code === 0) return resolve();
      reject(new Error(lastLine(stderr) || `${file} exited with ${killedBy ?? `code ${code}`}.`));
    });
  });
