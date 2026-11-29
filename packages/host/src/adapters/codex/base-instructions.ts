import type { AgentWorkspace } from "@starlight/core";
import { Effect, Option, Schema } from "effect";
import { CODING_INSTRUCTIONS, instructionsFor, isCoding } from "#adapters/agent.ts";
import { COMMAND_TIMEOUT_MS, completeOutput } from "#adapters/command.ts";
import { asError } from "#adapters/error.ts";
import { type Connection, perConnection } from "./connection.ts";

const CATALOG_LIMIT = 16 * 1024 * 1024;

const ROLE_INSTRUCTIONS = "These instructions replace any earlier ones about your role.";

const SANDBOX_INSTRUCTIONS =
  "If your commands run in a read-only sandbox without network access, the user can allow any command to run outside it. When a command in that sandbox needs to change files or use the network, run it with sandbox_permissions set to require_escalated, so Starlight asks the user. Do this the first time, without trying the sandbox first. Never say that the sandbox stops you from doing something before you've asked this way.";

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

const roleFor = (connection: Connection, model: string, workspace: Option.Option<AgentWorkspace>) => {
  const fileManager = instructionsFor(workspace);
  if (!isCoding(workspace)) return Effect.succeed(fileManager);
  return Effect.tryPromise({ try: () => readCodingPrompts(connection), catch: asError }).pipe(
    Effect.flatMap((prompts) => Effect.fromNullishOr(prompts.get(model))),
    Effect.map((prompt) => `${prompt}\n\n${CODING_INSTRUCTIONS}`),
    Effect.tapError((error) =>
      Effect.logWarning(`Codex's coding prompt for ${model} could not be read`, error),
    ),
    Effect.orElseSucceed(() => fileManager),
  );
};

export const baseInstructionsFor = (
  connection: Connection,
  model: string,
  workspace: Option.Option<AgentWorkspace>,
) =>
  Effect.map(roleFor(connection, model, workspace), (role) =>
    [role, ROLE_INSTRUCTIONS, ...(Option.isSome(workspace) ? [SANDBOX_INSTRUCTIONS] : [])].join(" "),
  );
