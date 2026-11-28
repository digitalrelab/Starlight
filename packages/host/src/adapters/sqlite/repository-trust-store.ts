import { RepositoryTrustStore } from "@starlight/core";
import { Effect, Layer } from "effect";
import { SqlClient } from "effect/sql";

export const SqliteRepositoryTrustStoreLive = Layer.effect(RepositoryTrustStore)(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    return RepositoryTrustStore.of({
      has: (id) =>
        sql`SELECT 1 FROM trusted_repositories WHERE id = ${id}`.pipe(
          Effect.map((rows) => rows.length > 0),
          Effect.orDie,
        ),
      add: (id) =>
        sql`INSERT INTO trusted_repositories ${sql.insert({ id })} ON CONFLICT (id) DO NOTHING`.pipe(
          Effect.asVoid,
          Effect.orDie,
        ),
      remove: (id) =>
        sql`DELETE FROM trusted_repositories WHERE id = ${id}`.pipe(Effect.asVoid, Effect.orDie),
    });
  }),
);
