import { stripVTControlCharacters } from "node:util";
import { type ProcessEnd, ProcessRunner } from "@starlight/core";
import { Effect, Layer } from "effect";
import { processTrees } from "./process-tree/index.ts";
import { StopFailed } from "./process-tree/process-trees.ts";
import {
  commandEnv,
  inShell,
  keepEnd,
  NOT_STARTED,
  type Program,
  SHELL,
  startError,
  startProgram,
} from "./start-program.ts";

const MERGE_OUTPUT = `exec ${SHELL} -fc "$0" 2>&1`;

const start = (program: Program) => {
  const { tree, ended } = startProgram(program, processTrees.startGuarded);
  const { root, stop, stopped } = tree;
  const { pid } = root;
  if (pid === undefined) throw new Error(NOT_STARTED);
  root.stderr.resume();
  const readEnd = keepEnd(root.stdout);

  const settle = async (): Promise<ProcessEnd> => {
    const confirmed = await Promise.race([ended.then(stop), stopped]);
    const end: ProcessEnd = confirmed
      ? { _tag: "Exited", failure: await ended }
      : { _tag: "StopFailed", message: new StopFailed().message };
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
        try: () => start({ ...inShell(MERGE_OUTPUT, command), directory, env }),
        catch: startError,
      }),
    ),
});
