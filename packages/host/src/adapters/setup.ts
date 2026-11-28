import { type ChildProcess, spawn } from "node:child_process";
import { Effect, Option } from "effect";
import { asError } from "./agent.ts";

const INSTALL_TIMEOUT_MS = 10 * 60 * 1000;

const SIGN_IN_TIMEOUT_MS = 5 * 60 * 1000;

const STDERR_TAIL = 4096;

interface Setup {
  readonly findExecutable: Effect.Effect<Option.Option<string>>;
  readonly installer: {
    readonly url: string;
    readonly shell: string;
    readonly env?: Readonly<Record<string, string>>;
  };
  readonly signIn: ReadonlyArray<string>;
  readonly onSetUp?: () => void;
}

interface Command {
  readonly file: string;
  readonly args: ReadonlyArray<string>;
  readonly env?: Readonly<Record<string, string>> | undefined;
  readonly timeout: number;
  readonly timedOut: string;
}

const download = async (url: string) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Couldn't download the installer (HTTP ${response.status}).`);
  return response.text();
};

export const makeSetup = ({ findExecutable, installer, signIn, onSetUp }: Setup) => {
  let running: Promise<void> | undefined;
  let child: ChildProcess | undefined;
  let cancelled = false;

  const execute = ({ file, args, env, timeout, timedOut }: Command) =>
    new Promise<void>((resolve, reject) => {
      const spawned = spawn(file, args, {
        env: { ...process.env, ...env },
        stdio: ["ignore", "ignore", "pipe"],
        timeout,
      });
      child = spawned;
      let stderr = "";
      spawned.stderr.setEncoding("utf8").on("data", (chunk: string) => {
        stderr = (stderr + chunk).slice(-STDERR_TAIL);
      });
      spawned.on("error", reject);
      spawned.on("close", (code, signal) => {
        child = undefined;
        if (code === 0 || cancelled) return resolve();
        if (signal) return reject(new Error(timedOut));
        const reason = stderr.trim().split("\n").at(-1)?.trim();
        reject(new Error(reason || `${file} exited with code ${code}.`));
      });
    });

  const perform = async (prepare: () => Promise<Command>) => {
    cancelled = false;
    const command = await prepare();
    if (cancelled) return;
    await execute(command);
    if (!cancelled) onSetUp?.();
  };

  const step = (prepare: () => Promise<Command>) =>
    Effect.tryPromise({
      try: () =>
        (running ??= perform(prepare).finally(() => {
          running = undefined;
        })),
      catch: asError,
    });

  return {
    install: step(async () => ({
      file: installer.shell,
      args: ["-c", await download(installer.url)],
      env: installer.env,
      timeout: INSTALL_TIMEOUT_MS,
      timedOut: "The installer took too long.",
    })),
    signIn: step(async () => {
      const executable = await Effect.runPromise(findExecutable);
      if (Option.isNone(executable)) throw new Error("Install it first.");
      return {
        file: executable.value,
        args: signIn,
        timeout: SIGN_IN_TIMEOUT_MS,
        timedOut: "Sign-in timed out. Try again.",
      };
    }),
    cancelSetup: Effect.sync(() => {
      cancelled = true;
      child?.kill();
    }),
  };
};
