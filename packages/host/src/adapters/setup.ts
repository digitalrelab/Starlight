import { type ChildProcess, spawn } from "node:child_process";
import { Effect, Option } from "effect";
import { asError } from "./agent.ts";
import { checkForUpdate, type Release } from "./release.ts";

const INSTALL_TIMEOUT_MS = 10 * 60 * 1000;

const UPDATE_TIMEOUT_MS = 10 * 60 * 1000;

const SIGN_IN_TIMEOUT_MS = 5 * 60 * 1000;

const STDERR_TAIL = 4096;

interface Setup {
  readonly findExecutable: Effect.Effect<Option.Option<string>>;
  readonly installer: {
    readonly url: string;
    readonly shell: string;
    readonly env?: Readonly<Record<string, string>>;
  };
  readonly release: Release;
  readonly signIn: ReadonlyArray<string>;
  readonly onSetUp?: () => void;
}

interface Command {
  readonly file: string;
  readonly args: ReadonlyArray<string>;
  readonly env?: Readonly<Record<string, string>> | undefined;
  readonly timeout: number;
  readonly timedOut: string;
  readonly verify?: () => Promise<void>;
}

const stopGroup = ({ pid }: ChildProcess) => {
  if (pid === undefined) return;
  try {
    process.kill(-pid);
  } catch {}
};

const download = async (url: string) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Couldn't download the installer (HTTP ${response.status}).`);
  return response.text();
};

export const makeSetup = ({ findExecutable, installer, release, signIn, onSetUp }: Setup) => {
  let running: Promise<void> | undefined;
  let child: ChildProcess | undefined;
  let cancelled = false;

  const execute = ({ file, args, env, timeout, timedOut }: Command) =>
    new Promise<void>((resolve, reject) => {
      const spawned = spawn(file, args, {
        env: { ...process.env, ...env },
        stdio: ["ignore", "ignore", "pipe"],
        detached: true,
      });
      child = spawned;
      const timer = setTimeout(() => stopGroup(spawned), timeout);
      let stderr = "";
      spawned.stderr.setEncoding("utf8").on("data", (chunk: string) => {
        stderr = (stderr + chunk).slice(-STDERR_TAIL);
      });
      spawned.on("error", reject);
      spawned.on("close", (code, signal) => {
        clearTimeout(timer);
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
    if (cancelled) return;
    onSetUp?.();
    await command.verify?.();
  };

  const step = (prepare: () => Promise<Command>) =>
    Effect.tryPromise({
      try: () =>
        (running ??= perform(prepare).finally(() => {
          running = undefined;
        })),
      catch: asError,
    });

  const installed = async () => {
    const executable = await Effect.runPromise(findExecutable);
    if (Option.isNone(executable)) throw new Error("Install it first.");
    return executable.value;
  };

  const hasUpdate = checkForUpdate(findExecutable, release);

  return {
    hasUpdate,
    install: step(async () => ({
      file: installer.shell,
      args: ["-c", await download(installer.url)],
      env: installer.env,
      timeout: INSTALL_TIMEOUT_MS,
      timedOut: "The installer took too long.",
    })),
    update: step(async () => ({
      file: await installed(),
      args: ["update"],
      timeout: UPDATE_TIMEOUT_MS,
      timedOut: "The update took too long.",
      verify: async () => {
        if (await Effect.runPromise(hasUpdate)) throw new Error("The update didn't install a newer version.");
      },
    })),
    signIn: step(async () => ({
      file: await installed(),
      args: signIn,
      timeout: SIGN_IN_TIMEOUT_MS,
      timedOut: "Sign-in timed out. Try again.",
    })),
    cancelSetup: Effect.sync(() => {
      cancelled = true;
      if (child) stopGroup(child);
    }),
  };
};
