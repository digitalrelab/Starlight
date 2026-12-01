import { Effect, Schema } from "effect";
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
    Effect.map(
      ({ models }) =>
        new Map(
          models.map(({ slug, base_instructions, multi_agent_version }) => [
            slug,
            { codingPrompt: base_instructions, canDelegate: multi_agent_version === SUPPORTED_SUBAGENTS },
          ]),
        ),
    ),
    Effect.runPromise,
  ),
);

export const detailsOf = (connection: Connection, model: string) =>
  Effect.tryPromise(() => readCatalog(connection)).pipe(
    Effect.flatMap((catalog) => Effect.fromNullishOr(catalog.get(model))),
    Effect.tapError((error) => Effect.logWarning(`Codex's details for ${model} could not be read`, error)),
    Effect.option,
  );

export type ModelDetails = Effect.Success<ReturnType<typeof detailsOf>>;
