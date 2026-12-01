import type { AgentWorkspace } from "@starlight/core";
import { Effect, Option, Schema } from "effect";
import { COMMAND_TIMEOUT_MS, completeOutput } from "#adapters/command.ts";
import { type Connection, perConnection } from "./connection.ts";

const OUTPUT_LIMIT = 16 * 1024 * 1024;

const SUPPORTED_SUBAGENTS = "v2";

const Catalog = Schema.fromJsonString(
  Schema.Struct({
    models: Schema.Array(
      Schema.Struct({
        slug: Schema.String,
        base_instructions: Schema.NonEmptyString,
        multi_agent_version: Schema.optionalKey(Schema.NullOr(Schema.String)),
      }),
    ),
  }),
);

const readCatalog = perConnection(({ server: { executable, env } }) =>
  completeOutput(executable, ["debug", "models"], {
    env,
    timeout: COMMAND_TIMEOUT_MS,
    maxBuffer: OUTPUT_LIMIT,
  }).pipe(
    Effect.flatMap(Schema.decodeUnknownEffect(Catalog)),
    Effect.map(({ models }) => new Map(models.map((model) => [model.slug, model]))),
    Effect.runPromise,
  ),
);

const find = (connection: Connection, model: string) =>
  Effect.tryPromise(() => readCatalog(connection)).pipe(
    Effect.flatMap((catalog) => Effect.fromNullishOr(catalog.get(model))),
    Effect.tapError((error) => Effect.logWarning(`Codex's details for ${model} could not be read`, error)),
    Effect.option,
  );

export const codingPromptFor = (connection: Connection, model: string) =>
  Effect.map(
    find(connection, model),
    Option.map(({ base_instructions }) => base_instructions),
  );

export const canDelegate = (
  connection: Connection,
  model: string,
  workspace: Option.Option<AgentWorkspace>,
) =>
  Option.isNone(workspace)
    ? Effect.succeed(false)
    : Effect.map(
        find(connection, model),
        Option.exists(({ multi_agent_version }) => multi_agent_version === SUPPORTED_SUBAGENTS),
      );
