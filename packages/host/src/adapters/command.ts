import { execFile, spawn } from "node:child_process";
import { Effect } from "effect";
import { processTrees } from "./process-tree/index.ts";
import { type Invocation, STOP_FAILED, StopFailed } from "./process-tree/process-trees.ts";
import { makeStop } from "./stop-process.ts";

const STDERR_TAIL = 4096;

export const COMMAND_TIMEOUT_MS = 10_000;

export type Environment = Readonly<Record<string, string>>;

export interface OutputLimits {
  readonly timeout: number;
  readonly maxBuffer?: number;
  readonly env?: NodeJS.ProcessEnv;
}

const execute = (
  file: string,
  args: ReadonlyArray<string>,
  { timeout, env, ...limits }: OutputLimits,
  settle: (error: Error | null, stdout: string, stderr: string) => Effect.Effect<string, Error>,
) =>
  Effect.callback<string, Error>((resume) => {
    const child = execFile(
      file,
      args,
      { ...limits, env: { ...process.env, ...env }, windowsHide: true },
      (...result) => {
        clearTimeout(timer);
        resume(settle(...result));
      },
    );
    const stopChild = makeStop(child);
    const stop = () =>
      void stopChild().then((stopped) => {
        if (!stopped) resume(Effect.fail(new StopFailed()));
      });
    const timer = setTimeout(stop, timeout);
    return Effect.sync(stop);
  });

const lastLine = (text: string) => text.trim().split("\n").at(-1)?.trim() ?? "";

export const output = (file: string, args: ReadonlyArray<string>, limits: Partial<OutputLimits> = {}) =>
  execute(file, args, { timeout: COMMAND_TIMEOUT_MS, ...limits }, (error, stdout) =>
    error && !stdout ? Effect.fail(error) : Effect.succeed(stdout.trim()),
  );

export const completeOutput = (file: string, args: ReadonlyArray<string>, limits: OutputLimits) =>
  execute(file, args, limits, (error, stdout, stderr) =>
    error ? Effect.fail(new Error(lastLine(stderr))) : Effect.succeed(stdout),
  );

export interface Command extends Invocation {
  readonly env?: NodeJS.ProcessEnv | undefined;
  readonly onStderr?: (stderr: string) => void;
}

export const runCommand = ({ file, args, env, onStderr }: Command, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const { root, stop: stopTree } = processTrees.start({ file, args }, (invocation) =>
      spawn(invocation.file, invocation.args, {
        env: { ...process.env, ...env },
        stdio: ["ignore", "ignore", "pipe"],
        detached: invocation.detached,
        windowsHide: true,
      }),
    );
    let stopping: Promise<void> | undefined;
    const stop = () => {
      stopping = stopTree().then((stopped) => {
        if (stopped) return;
        Effect.runFork(Effect.logWarning(STOP_FAILED, file));
        reject(new StopFailed());
      });
    };
    signal.addEventListener("abort", stop, { once: true });
    let stderr = "";
    root.stderr.setEncoding("utf8").on("data", (chunk: string) => {
      stderr = (stderr + chunk).slice(-STDERR_TAIL);
      onStderr?.(stderr);
    });
    root.on("error", reject);
    root.on("close", async (code, killedBy) => {
      signal.removeEventListener("abort", stop);
      await stopping;
      if (code === 0) return resolve();
      reject(new Error(lastLine(stderr) || `${file} exited with ${killedBy ?? `code ${code}`}.`));
    });
  });
