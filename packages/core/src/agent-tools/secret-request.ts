import { Array as Arr, Effect, Option, Schema } from "effect";
import type { Approvals } from "#agent-access/approvals.ts";
import type { ProcessCommand } from "#ports.ts";
import { refused } from "./command.ts";
import type { AgentChat } from "./tool.ts";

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

export const requestSecretEnv = Effect.fnUntraced(function* (
  approvals: Approvals["Service"],
  chat: AgentChat,
  { command, directory }: Omit<ProcessCommand, "env">,
  { reason, secrets }: typeof SecretRequest.Type,
  stepId: string | null,
) {
  const granted = yield* approvals.requestSecrets(
    chat.id,
    { _tag: "SecretCommand", command, directory, reason, secrets },
    stepId,
  );
  if (Option.isNone(granted)) return yield* refused;
  return Object.fromEntries(
    Arr.zip(
      secrets.map(({ name }) => name),
      granted.value,
    ),
  );
});
