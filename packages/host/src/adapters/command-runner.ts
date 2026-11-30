import { CommandRunner } from "@starlight/core";
import { Effect, Layer } from "effect";
import { runProcess } from "./run-process.ts";
import { commandEnv, inShell } from "./spawn-group.ts";

export const CommandRunnerLive = Layer.succeed(CommandRunner)({
  run: ({ command, env: secrets, ...limits }) =>
    Effect.flatMap(commandEnv(secrets), (env) => runProcess({ ...limits, ...inShell(command), env })),
});
