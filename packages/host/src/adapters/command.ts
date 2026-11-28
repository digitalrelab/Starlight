import { type ChildProcess, execFile, spawn } from "node:child_process";
import { Effect } from "effect";

const STDERR_TAIL = 4096;

export const COMMAND_TIMEOUT_MS = 10_000;

export const output = (file: string, args: ReadonlyArray<string>) =>
  Effect.callback<string, Error>((resume) => {
    const child = execFile(file, args, { timeout: COMMAND_TIMEOUT_MS }, (error, stdout) => {
      if (error && !stdout) resume(Effect.fail(error));
      else resume(Effect.succeed(stdout.trim()));
    });
    return Effect.sync(() => child.kill());
  });

const lastLine = (text: string) => text.trim().split("\n").at(-1)?.trim() ?? "";

export const completeOutput = (
  file: string,
  args: ReadonlyArray<string>,
  limits: { readonly timeout: number; readonly maxBuffer: number },
) =>
  Effect.callback<string, Error>((resume) => {
    const child = execFile(file, args, limits, (error, stdout, stderr) => {
      resume(error ? Effect.fail(new Error(lastLine(stderr))) : Effect.succeed(stdout));
    });
    return Effect.sync(() => child.kill());
  });

export interface Command {
  readonly file: string;
  readonly args: ReadonlyArray<string>;
  readonly env?: Readonly<Record<string, string>> | undefined;
  readonly onStderr?: (stderr: string) => void;
}

const stopGroup = ({ pid }: ChildProcess) => {
  if (pid === undefined) return;
  try {
    process.kill(-pid);
  } catch {}
};

export const runCommand = ({ file, args, env, onStderr }: Command, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const spawned = spawn(file, args, {
      env: { ...process.env, ...env },
      stdio: ["ignore", "ignore", "pipe"],
      detached: true,
    });
    const stop = () => stopGroup(spawned);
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
