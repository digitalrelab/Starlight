import type { CommandLimits } from "@starlight/core";
import { Effect } from "effect";
import { processTrees } from "./process-tree/index.ts";
import { STOP_FAILED } from "./process-tree/process-trees.ts";
import { keepEnd, type Program, startError, startProgram } from "./start-program.ts";

const TIMED_OUT = "The command didn't finish in time, so Starlight stopped it.";

const start = (program: Program) => {
  const { root, stop, ended } = startProgram(program, processTrees.start);
  const stdout = keepEnd(root.stdout);
  const stderr = keepEnd(root.stderr);
  return { ended, output: () => ({ stdout: stdout(), stderr: stderr() }), stop };
};

export const runProcess = (options: Program & Pick<CommandLimits, "timeout">) =>
  Effect.acquireUseRelease(
    Effect.try({ try: () => start(options), catch: startError }),
    Effect.fnUntraced(function* ({ ended, output, stop }) {
      const failure = yield* Effect.promise(() => ended).pipe(
        Effect.timeoutOrElse({ duration: options.timeout, orElse: () => Effect.succeed(TIMED_OUT) }),
      );
      const result = output();
      const stopped = yield* Effect.promise(stop);
      return { failure: stopped ? failure : STOP_FAILED, ...result };
    }),
    ({ stop }) =>
      Effect.flatMap(Effect.promise(stop), (stopped) =>
        stopped ? Effect.void : Effect.logWarning(STOP_FAILED),
      ),
  );
