import { type CommandLimits, CommandRunner } from "@starlight/core";
import { Effect, Layer } from "effect";
import { commandEnv, inShell, keepEnd, NOT_STARTED, type Program, spawnGroup } from "./spawn-group.ts";
import { makeStop } from "./stop-process.ts";

const TIMED_OUT = "The command didn't finish in time, so Starlight stopped it.";

const start = (program: Program) => {
  const { child, ended } = spawnGroup(program);
  const stop = makeStop(child, { group: true });
  const stdout = keepEnd(child.stdout);
  const stderr = keepEnd(child.stderr);
  return { ended, output: () => ({ stdout: stdout(), stderr: stderr() }), stop };
};

export const runProcess = (options: Program & Pick<CommandLimits, "timeout">) =>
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
  run: ({ command, env: secrets, ...limits }) =>
    Effect.flatMap(commandEnv(secrets), (env) => runProcess({ ...limits, ...inShell(command), env })),
});
