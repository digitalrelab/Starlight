import { Effect, Option, Redacted, Schema } from "effect";
import { commandTitle } from "#agent-access/action-title.ts";
import { Approvals } from "#agent-access/approvals.ts";
import { CommandRunner, CommandShell } from "#ports.ts";
import { COMMAND_TIMEOUT, Directory, makeDirectoryFor, refused, reportOf } from "./command.ts";
import { SECRET_HANDLING, SecretRequest } from "./secret-request.ts";
import { tool } from "./tool.ts";

export const makeSecretTools = Effect.gen(function* () {
  const approvals = yield* Approvals;
  const commands = yield* CommandRunner;
  const shell = yield* CommandShell;
  const directoryFor = yield* makeDirectoryFor;

  return [
    tool(
      "run_with_secrets",
      `Run one command that needs secrets, like passwords, tokens or keys, and finishes by itself. For servers, watchers, long builds and anything else that keeps running, use start_process with secretRequest instead. ${SECRET_HANDLING} Put steps that need the same secrets in one command. The command runs in ${shell.name} without the user's startup files or any input, and has ${COMMAND_TIMEOUT} to finish. Anything it leaves running is stopped.`,
      Schema.Struct({
        command: Schema.NonEmptyString.annotate({
          description: `The command, which reads each secret from its environment variable, like ${shell.readVariable("STRIPE_KEY")}. Never put a secret itself here.`,
        }),
        directory: Directory,
        ...SecretRequest.fields,
      }),
      (_chat, { command }) => Effect.succeed(commandTitle(command, true)),
      (chat, { command, reason, secrets, ...input }, step) =>
        Effect.gen(function* () {
          const directory = yield* directoryFor(chat, step, input.directory);
          const granted = yield* approvals.requestSecrets(
            chat.id,
            { _tag: "SecretCommand", command, directory, reason, secrets },
            step,
          );
          if (Option.isNone(granted)) return yield* refused;
          const env = granted.value;
          const result = yield* commands.run({ command, directory, env, timeout: COMMAND_TIMEOUT });
          return reportOf(result, Object.values(env).map(Redacted.value));
        }),
      "Command",
    ),
  ];
});
