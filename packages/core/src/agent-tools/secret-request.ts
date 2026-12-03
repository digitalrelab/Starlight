import { Schema } from "effect";

export const SECRET_HANDLING =
  "Starlight asks the user for the secrets, passes them as environment variables and hides them in the output. To reuse one in this chat, ask with the same name, label and detail. Don't print, encode or save secrets unless the user asks.";

const Secret = Schema.Struct({
  name: Schema.String.annotate({
    description: "Its environment variable.",
  }).check(Schema.isPattern(/^[A-Za-z_][A-Za-z0-9_]*$/)),
  label: Schema.NonEmptyString.annotate({
    description: "What to ask the user for, without its detail.",
  }),
  detail: Schema.optionalKey(
    Schema.NonEmptyString.annotate({
      description: "Which account, environment or access it's for. Leave it out if the label says enough.",
    }),
  ),
  placeholder: Schema.optionalKey(
    Schema.NonEmptyString.annotate({
      description: "Hint in its empty field on where to get it.",
    }),
  ),
});

const Secrets = Schema.Array(Secret).check(
  Schema.makeFilter(
    (secrets) =>
      (secrets.length > 0 && new Set(secrets.map(({ name }) => name)).size === secrets.length) ||
      "Expected at least one secret, each with a different name",
  ),
);

export const SecretRequest = Schema.Struct({
  reason: Schema.NonEmptyString.annotate({
    description:
      "What the command uses the secrets for, shown to the user: one short, plain sentence. Don't describe how the secrets are handled.",
  }),
  secrets: Secrets,
});
