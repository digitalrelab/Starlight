import { agentInstructionsFor, type AgentWorkspace } from "@starlight/core";
import { Effect, Option, Schema } from "effect";
import { isCoding } from "#adapters/agent.ts";
import { COMMAND_TIMEOUT_MS, completeOutput } from "#adapters/command.ts";
import { type Connection, perConnection } from "./connection.ts";

const CATALOG_LIMIT = 16 * 1024 * 1024;

const SANDBOX_INSTRUCTIONS =
  "If your commands run in a read-only sandbox without network access, the user can allow any command to run outside it. When a command in that sandbox needs to change files or use the network, run it with sandbox_permissions set to require_escalated, so Starlight asks the user. Do this the first time, without trying the sandbox first. Never say that the sandbox stops you from doing something before you've asked this way.";

const PRECEDENCE_INSTRUCTIONS =
  "These instructions replace any earlier ones about your role, this project and your access to it.";

const Catalog = Schema.fromJsonString(
  Schema.Struct({
    models: Schema.Array(Schema.Struct({ slug: Schema.String, base_instructions: Schema.NonEmptyString })),
  }),
);

const readCodingPrompts = perConnection(({ server }) =>
  completeOutput(server.executable, ["debug", "models"], {
    timeout: COMMAND_TIMEOUT_MS,
    maxBuffer: CATALOG_LIMIT,
  }).pipe(
    Effect.flatMap(Schema.decodeUnknownEffect(Catalog)),
    Effect.map(({ models }) => new Map(models.map((model) => [model.slug, model.base_instructions]))),
    Effect.runPromise,
  ),
);

const codingPromptFor = (connection: Connection, model: string) =>
  Effect.tryPromise(() => readCodingPrompts(connection)).pipe(
    Effect.flatMap((prompts) => Effect.fromNullishOr(prompts.get(model))),
    Effect.tapError((error) =>
      Effect.logWarning(`Codex's coding prompt for ${model} could not be read`, error),
    ),
    Effect.option,
  );

export const baseInstructionsFor = Effect.fnUntraced(function* (
  connection: Connection,
  model: string,
  workspace: Option.Option<AgentWorkspace>,
) {
  const codingPrompt = isCoding(workspace) ? yield* codingPromptFor(connection, model) : Option.none();
  return [
    ...Option.toArray(codingPrompt),
    agentInstructionsFor(workspace),
    ...(Option.isSome(workspace) ? [SANDBOX_INSTRUCTIONS] : []),
    PRECEDENCE_INSTRUCTIONS,
  ].join("\n\n");
});
