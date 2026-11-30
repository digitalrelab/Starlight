import { Array as Arr, Effect, Option, Redacted, Schema } from "effect";
import { commandTitle } from "#agent-access/action-title.ts";
import { Approvals } from "#agent-access/approvals.ts";
import { CommandRunner } from "#ports.ts";
import { COMMAND_TIMEOUT, Directory, directoryFor, refused, runCommand } from "./command.ts";
import { tool } from "./tool.ts";

const Secret = Schema.Struct({
  name: Schema.String.annotate({
    description: "The environment variable the command reads the secret from, like STRIPE_KEY.",
  }).check(Schema.isPattern(/^[A-Za-z_][A-Za-z0-9_]*$/)),
  label: Schema.NonEmptyString.annotate({
    description: "What the user needs to enter, like “Stripe test key”.",
  }),
});

const Secrets = Schema.Array(Secret).check(
  Schema.makeFilter(
    (secrets) =>
      (secrets.length > 0 && new Set(secrets.map(({ name }) => name)).size === secrets.length) ||
      "Expected at least one secret, each with a different name",
  ),
);

export const makeSecretTools = Effect.gen(function* () {
  const approvals = yield* Approvals;
  const commands = yield* CommandRunner;

  return [
    tool(
      "run_with_secrets",
      `Run one command that needs secrets, like passwords, tokens or keys. Starlight asks the user for them, gives them only to this command as environment variables, and hides them in its output. They aren't kept, so put steps that need the same secrets in one command. Don't print, encode or save the secrets unless the user asked you to. The command runs in zsh without the user's startup files or any input, and has ${COMMAND_TIMEOUT} to finish. Anything it leaves running is stopped.`,
      Schema.Struct({
        command: Schema.NonEmptyString.annotate({
          description:
            'The command, which reads each secret from its environment variable, like "$STRIPE_KEY". Never put a secret itself here.',
        }),
        directory: Directory,
        reason: Schema.NonEmptyString.annotate({
          description:
            "What the command uses the secrets for, in one short, plain sentence, like “Deploys the site to Cloudflare.” The user sees it when they're asked for the secrets. Don't describe how the secrets are handled.",
        }),
        secrets: Secrets,
      }),
      (_chat, { command }) => Effect.succeed(commandTitle(command, true)),
      (chat, { command, reason, secrets, ...input }, stepId) =>
        Effect.gen(function* () {
          const directory = yield* directoryFor(chat, input.directory);
          const granted = yield* approvals.requestSecrets(
            chat.id,
            { _tag: "SecretCommand", command, directory, reason, secrets },
            stepId,
          );
          if (Option.isNone(granted)) return yield* refused;
          const run = commands.run({
            command,
            directory,
            env: Object.fromEntries(
              Arr.zip(
                secrets.map(({ name }) => name),
                granted.value,
              ),
            ),
            timeout: COMMAND_TIMEOUT,
          });
          return yield* runCommand(chat, run, granted.value.map(Redacted.value));
        }),
      "Command",
    ),
  ];
});
