import { Effect, type Option } from "effect";
import { type Command, type Environment, runCommand } from "./command.ts";
import { asError } from "./error.ts";
import { requireExecutable } from "./executable.ts";
import { fetchText } from "./http.ts";
import { StopFailed } from "./process-tree/process-trees.ts";
import { checkForUpdate, type Release } from "./release.ts";
import { agentEnv } from "./shell.ts";

const INSTALL_TIMEOUT_MS = 10 * 60 * 1000;

const SIGN_IN_TIMEOUT_MS = 5 * 60 * 1000;

interface Setup {
  readonly findExecutable: Effect.Effect<Option.Option<string>>;
  readonly installer: {
    readonly url: string;
    readonly shell: string;
    readonly env?: Environment;
  };
  readonly release: Release;
  readonly signIn: ReadonlyArray<string>;
  readonly onSetUp?: () => void;
}

interface Step extends Command {
  readonly timeout: number;
  readonly timedOut: string;
  readonly verify?: () => Promise<void>;
}

type Prepare = (signal: AbortSignal) => Promise<Step>;

export const makeSetup = ({ findExecutable, installer, release, signIn, onSetUp }: Setup) => {
  let running: Promise<void> | undefined;
  let controller: AbortController | undefined;

  const execute = async ({ timeout, timedOut, ...command }: Step, signal: AbortSignal) => {
    const expiry = AbortSignal.timeout(timeout);
    try {
      await runCommand(command, AbortSignal.any([signal, expiry]));
    } catch (error) {
      throw expiry.aborted && !(error instanceof StopFailed) ? new Error(timedOut) : error;
    }
  };

  const perform = async (prepare: Prepare) => {
    const { signal } = (controller = new AbortController());
    try {
      const prepared = await prepare(signal);
      signal.throwIfAborted();
      await execute(prepared, signal);
      onSetUp?.();
      await prepared.verify?.();
    } catch (error) {
      if (!signal.aborted || error instanceof StopFailed) throw error;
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

  const resolveAgent = (signal: AbortSignal) =>
    Effect.runPromise(Effect.all({ file: requireExecutable(findExecutable), env: agentEnv }), { signal });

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
      ...(await resolveAgent(signal)),
      args: ["update"],
      timeout: INSTALL_TIMEOUT_MS,
      timedOut: "The update took too long.",
      verify: async () => {
        if (await Effect.runPromise(hasUpdate, { signal }))
          throw new Error("The update didn't install a newer version.");
      },
    })),
    signIn: step(async (signal) => ({
      ...(await resolveAgent(signal)),
      args: signIn,
      timeout: SIGN_IN_TIMEOUT_MS,
      timedOut: "Sign-in timed out. Try again.",
    })),
    cancelSetup: Effect.sync(() => controller?.abort()),
  };
};
