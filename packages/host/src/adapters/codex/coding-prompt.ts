import { Effect, Option, Schema } from "effect";
import { COMMAND_TIMEOUT_MS, completeOutput } from "#adapters/command.ts";
import { asError } from "#adapters/error.ts";
import type { Connection } from "./connection.ts";
import { perConnection } from "./per-connection.ts";

const CATALOG_LIMIT = 16 * 1024 * 1024;

const Catalog = Schema.fromJsonString(
  Schema.Struct({
    models: Schema.Array(Schema.Struct({ slug: Schema.String, base_instructions: Schema.NonEmptyString })),
  }),
);

const readPrompts = perConnection(({ executable }) =>
  Effect.runPromise(
    completeOutput(executable, ["debug", "models"], {
      timeout: COMMAND_TIMEOUT_MS,
      maxBuffer: CATALOG_LIMIT,
    }).pipe(
      Effect.flatMap(Schema.decodeUnknownEffect(Catalog)),
      Effect.map(({ models }) => new Map(models.map((model) => [model.slug, model.base_instructions]))),
    ),
  ),
);

export const codingPromptFor = (connection: Connection, model: string) =>
  Effect.tryPromise({ try: () => readPrompts(connection), catch: asError }).pipe(
    Effect.flatMap((prompts) =>
      Effect.fromNullishOr(prompts.get(model)).pipe(
        Effect.mapError(() => new Error(`Codex has no coding prompt for ${model}.`)),
      ),
    ),
    Effect.tapError((error) => Effect.logWarning("Codex's coding prompt could not be read", error)),
    Effect.option,
    Effect.map(Option.getOrNull),
  );
