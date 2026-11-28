import { EntryRef } from "@starlight/contracts";
import { CheckpointStore } from "@starlight/core";
import { Effect, Layer, Schema } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";
import { Patterns } from "./ignore-store.ts";

const Row = Schema.Struct({ token: Schema.String, patterns: Patterns });

export const SqliteCheckpointStoreLive = Layer.effect(CheckpointStore)(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;

    const roots = SqlSchema.findAll({
      Request: Schema.Void,
      Result: EntryRef,
      execute: () => sql`SELECT source, root AS id FROM checkpoints`,
    });

    const find = SqlSchema.findOneOption({
      Request: EntryRef,
      Result: Row,
      execute: ({ source, id }) =>
        sql`SELECT token, patterns FROM checkpoints WHERE source = ${source} AND root = ${id}`,
    });

    return CheckpointStore.of({
      roots: Effect.orDie(roots(undefined)),
      get: (root) => find(root).pipe(Effect.orDie),
      save: ({ source, id }, checkpoint) =>
        sql`
          INSERT INTO checkpoints ${sql.insert({ source, root: id, ...Schema.encodeSync(Row)(checkpoint) })}
          ON CONFLICT (source, root) DO UPDATE SET token = excluded.token, patterns = excluded.patterns
        `.pipe(Effect.asVoid, Effect.orDie),
      remove: ({ source, id }) =>
        sql`DELETE FROM checkpoints WHERE source = ${source} AND root = ${id}`.pipe(
          Effect.asVoid,
          Effect.orDie,
        ),
    });
  }),
);
