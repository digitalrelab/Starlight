import { type ChildProcess, spawn } from "node:child_process";
import { Effect, Option } from "effect";
import { asError } from "./agent.ts";
import { fetchText } from "./http.ts";
import { checkForUpdate, type Release } from "./release.ts";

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

type Prepare = (signal: AbortSignal) => Promise<Command>;

const stopGroup = ({ pid }: ChildProcess) => {
  if (pid === undefined) return;
  try {
    process.kill(-pid);
  } catch {}
};

export const makeSetup = ({ findExecutable, installer, release, signIn, onSetUp }: Setup) => {
  let running: Promise<void> | undefined;
  let controller: AbortController | undefined;

  const execute = ({ file, args, env, timeout, timedOut }: Command, signal: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
      const spawned = spawn(file, args, {
        env: { ...process.env, ...env },
        stdio: ["ignore", "ignore", "pipe"],
        detached: true,
      });
      const stop = () => stopGroup(spawned);
      signal.addEventListener("abort", stop);
      process.once("exit", stop);
      let expired = false;
      const timer = setTimeout(() => {
        expired = true;
        stop();
      }, timeout);
      let stderr = "";
      spawned.stderr.setEncoding("utf8").on("data", (chunk: string) => {
        stderr = (stderr + chunk).slice(-STDERR_TAIL);
      });
      spawned.on("error", reject);
      spawned.on("close", (code, killedBy) => {
        clearTimeout(timer);
        process.off("exit", stop);
        signal.removeEventListener("abort", stop);
        if (code === 0) return resolve();
        if (expired) return reject(new Error(timedOut));
        const reason = stderr.trim().split("\n").at(-1)?.trim();
        reject(new Error(reason || `${file} exited with ${killedBy ?? `code ${code}`}.`));
      });
    });

  const perform = async (prepare: Prepare) => {
    const { signal } = (controller = new AbortController());
    try {
      const command = await prepare(signal);
      signal.throwIfAborted();
      await execute(command, signal);
      onSetUp?.();
      await command.verify?.();
    } catch (error) {
      if (!signal.aborted) throw error;
    }
  };

  const step = (prepare: Prepare) =>
    Effect.tryPromise({
      try: () =>
        (running ??= perform(prepare).finally(() => {
          running = undefined;
        })),
      catch: asError,
    });

  const requireExecutable = async (signal: AbortSignal) => {
    const executable = await Effect.runPromise(findExecutable, { signal });
    if (Option.isNone(executable)) throw new Error("Install it first.");
    return executable.value;
  };

  const hasUpdate = checkForUpdate(findExecutable, release);

  return {
    hasUpdate,
    install: step(async (signal) => ({
      file: installer.shell,
      args: ["-c", await fetchText(installer.url, signal)],
      env: installer.env,
      timeout: INSTALL_TIMEOUT_MS,
      timedOut: "The installer took too long.",
    })),
    update: step(async (signal) => ({
      file: await requireExecutable(signal),
      args: ["update"],
      timeout: INSTALL_TIMEOUT_MS,
      timedOut: "The update took too long.",
      verify: async () => {
        if (await Effect.runPromise(hasUpdate, { signal }))
          throw new Error("The update didn't install a newer version.");
      },
    })),
    signIn: step(async (signal) => ({
      file: await requireExecutable(signal),
      args: signIn,
      timeout: SIGN_IN_TIMEOUT_MS,
      timedOut: "Sign-in timed out. Try again.",
    })),
    cancelSetup: Effect.sync(() => controller?.abort()),
  };
};
