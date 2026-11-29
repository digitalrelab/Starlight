import { Effect, Option, Redacted, Schema } from "effect";
import { commandTitle } from "#agent-access/action-title.ts";
import { Approvals } from "#agent-access/approvals.ts";
import { type CommandOutput, CommandRunner } from "#ports.ts";
import { hideSecrets } from "./hide-secrets.ts";
import { text, tool, ToolFailed } from "./tool.ts";

export const SECRET_INSTRUCTIONS =
  "Never ask the user to put a password, token, key or other secret in the chat or in a file. When a command needs one, run it with run_with_secrets. If you don't have that tool, ask the user to start a new chat.";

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

const sectionOf = (title: string, output: CommandOutput, values: ReadonlyArray<string>) => {
  if (output.text === "") return [];
  return [`${title}${output.cut ? " (only the end)" : ""}:\n${hideSecrets(output, values)}`];
};

export const makeSecretTools = Effect.gen(function* () {
  const approvals = yield* Approvals;
  const commands = yield* CommandRunner;

  return [
    tool(
      "run_with_secrets",
      "Run one command that needs secrets, like passwords, tokens or keys. Starlight shows the user the command and asks them for the secrets, and only this command gets them, as environment variables. You never see them: Starlight hides them in the output. They aren't kept, so put steps that need the same secrets in one command. Don't print, encode or save the secrets unless the user asked you to. The command runs in zsh without the user's startup files or any input, and has 10 minutes to finish. Anything it leaves running is stopped.",
      Schema.Struct({
        command: Schema.NonEmptyString.annotate({
          description:
            'The command, which reads each secret from its environment variable, like "$STRIPE_KEY". Never put a secret itself here.',
        }),
        directory: Schema.optionalKey(
          Schema.String.annotate({
            description:
              "The full path of the folder to run the command in. Leave it out for the project's first folder.",
          }).check(Schema.isPattern(/^\//)),
        ),
        reason: Schema.NonEmptyString.annotate({
          description: "Why the command needs the secrets, in one short sentence for the user.",
        }),
        secrets: Secrets,
      }),
      (_chat, { command }) => Effect.succeed(`${commandTitle(command)} with secrets`),
      (chat, { command, directory, reason, secrets }) =>
        Effect.gen(function* () {
          if (Option.isNone(chat.directory))
            return yield* new ToolFailed({ message: "You can't run commands in this chat right now." });
          const place = directory ?? chat.directory.value;
          const granted = yield* approvals.requestSecrets(chat.id, {
            _tag: "SecretCommand",
            command,
            directory: place,
            reason,
            secrets,
          });
          if (Option.isNone(granted)) return yield* new ToolFailed({ message: "This wasn't allowed." });
          const { failure, stdout, stderr } = yield* commands.run({
            command,
            directory: place,
            env: Object.fromEntries(
              granted.value.map((value, index) => [secrets[index]?.name ?? "", value] as const),
            ),
          });
          const values = granted.value.map(Redacted.value);
          return text(
            [
              failure ?? "The command finished.",
              ...sectionOf("Output", stdout, values),
              ...sectionOf("Error output", stderr, values),
            ].join("\n\n"),
            failure !== null,
          );
        }),
      "Command",
    ),
  ];
});
