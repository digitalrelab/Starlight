import { EntryId, RepositoryId, SourceId } from "@starlight/contracts";
import { RepositoryTrustStore } from "@starlight/core";
import { Effect, Layer, Schema } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";

const Row = Schema.Struct({ id: RepositoryId, name: Schema.String, source: SourceId, root: EntryId });

export const SqliteRepositoryTrustStoreLive = Layer.effect(RepositoryTrustStore)(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;

    const list = SqlSchema.findAll({
      Request: Schema.Void,
      Result: Row,
      execute: () =>
        sql`SELECT id, name, source, root FROM trusted_repositories ORDER BY name COLLATE NOCASE, root`,
    });

    return RepositoryTrustStore.of({
      list: list(undefined).pipe(
        Effect.map((rows) =>
          rows.map(({ source, root, ...row }) => ({ ...row, root: { source, id: root } })),
        ),
        Effect.orDie,
      ),
      has: (id) =>
        sql`SELECT 1 FROM trusted_repositories WHERE id = ${id}`.pipe(
          Effect.map((rows) => rows.length > 0),
          Effect.orDie,
        ),
      add: ({ id, name, root }) =>
        sql`
          INSERT INTO trusted_repositories ${sql.insert({ id, name, source: root.source, root: root.id })}
          ON CONFLICT (id) DO NOTHING
        `.pipe(Effect.asVoid, Effect.orDie),
      remove: (id) =>
        sql`DELETE FROM trusted_repositories WHERE id = ${id}`.pipe(Effect.asVoid, Effect.orDie),
    });
  }),
);
