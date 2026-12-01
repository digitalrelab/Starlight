import { stripVTControlCharacters } from "node:util";
import { type ProcessEnd, ProcessRunner } from "@starlight/core";
import { Effect, Layer } from "effect";
import { processTrees } from "./process-tree/index.ts";
import { STOP_FAILED } from "./process-tree/process-trees.ts";
import { commandEnv, inShellWithMergedOutput } from "./shell.ts";
import { keepEnd, NOT_STARTED, type Program, startError, startProgram } from "./start-program.ts";

const start = (program: Program) => {
  const { root, stop, stopped, ended } = startProgram(program, processTrees.startGuarded);
  const { pid } = root;
  if (pid === undefined) throw new Error(NOT_STARTED);
  root.stderr.resume();
  const readEnd = keepEnd(root.stdout);

  const settle = async (): Promise<ProcessEnd> => {
    const confirmed = await Promise.race([ended.then(stop), stopped]);
    const end: ProcessEnd = confirmed
      ? { _tag: "Exited", failure: await ended }
      : { _tag: "StopFailed", message: STOP_FAILED };
    root.stdout.destroy();
    root.stderr.destroy();
    return end;
  };
  const settled = settle();

  return {
    pid,
    output: () => {
      const { text, ...cuts } = readEnd();
      return { ...cuts, text: stripVTControlCharacters(text).replace(/\r\n?/g, "\n") };
    },
    ended: Effect.promise(() => settled),
    stop: () => void stop(),
  };
};

export const ProcessRunnerLive = Layer.succeed(ProcessRunner)({
  start: ({ command, directory, env: secrets }) =>
    Effect.flatMap(Effect.interruptible(commandEnv(secrets)), (env) =>
      Effect.try({
        try: () => start({ ...inShellWithMergedOutput(command), directory, env }),
        catch: startError,
      }),
    ),
});
