import { Schema } from "effect";

export const SECRET_HANDLING =
  "Starlight asks the user for the secrets, gives them only to this command as environment variables, and hides them in its output. They aren't saved, so the user is asked again each time. Don't print, encode or save the secrets unless the user asked you to.";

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

export const SecretRequest = Schema.Struct({
  reason: Schema.NonEmptyString.annotate({
    description:
      "What the command uses the secrets for, in one short, plain sentence, like “Deploys the site to Cloudflare.” The user sees it when they're asked for the secrets. Don't describe how the secrets are handled.",
  }),
  secrets: Secrets,
});
