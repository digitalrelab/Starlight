import { CleanupStore } from "@starlight/core";
import { Effect, Layer, Schema } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";

const Row = Schema.Struct({ kind: Schema.String, target: Schema.String });

export const SqliteCleanupStoreLive = Layer.effect(CleanupStore)(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;

    const list = SqlSchema.findAll({
      Request: Schema.Void,
      Result: Row,
      execute: () => sql`SELECT kind, target FROM cleanups`,
    });

    return CleanupStore.of({
      list: Effect.orDie(list()),
      remove: ({ kind, target }) =>
        sql`DELETE FROM cleanups WHERE kind = ${kind} AND target = ${target}`.pipe(
          Effect.asVoid,
          Effect.orDie,
        ),
    });
  }),
);
