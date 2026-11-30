import type { CommandLimits } from "@starlight/core";
import { Effect } from "effect";
import { processTrees } from "./process-tree/index.ts";
import { StopFailed } from "./process-tree/process-trees.ts";
import { keepEnd, type Program, startError, startProgram } from "./start-program.ts";

const TIMED_OUT = "The command didn't finish in time, so Starlight stopped it.";

const start = (program: Program) => {
  const { tree, ended } = startProgram(program, processTrees.start);
  const stdout = keepEnd(tree.root.stdout);
  const stderr = keepEnd(tree.root.stderr);
  return { ended, output: () => ({ stdout: stdout(), stderr: stderr() }), stop: tree.stop };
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
      return { failure: stopped ? failure : new StopFailed().message, ...result };
    }),
    ({ stop }) =>
      Effect.flatMap(Effect.promise(stop), (stopped) =>
        stopped ? Effect.void : Effect.logWarning(new StopFailed().message),
      ),
  );
