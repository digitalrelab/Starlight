import { Actor, EntryId, FileVersion, SourceId, SourceKey } from "@starlight/contracts";
import { LinkUpdateStore } from "@starlight/core";
import { Effect, Layer, Schema } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";

const MoveRow = Schema.Struct({
  source: SourceId,
  from_entry: EntryId,
  to_entry: EntryId,
  actor: Schema.fromJsonString(Actor),
  attempts: Schema.Number,
});

const WriteRow = Schema.Struct({ source: SourceId, key: SourceKey, version: FileVersion });

export const SqliteLinkUpdateStoreLive = Layer.effect(LinkUpdateStore)(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;

    const moves = SqlSchema.findAll({
      Request: Schema.Void,
      Result: MoveRow,
      execute: () => sql`
        SELECT source, from_entry, to_entry, actor, attempts FROM link_moves ORDER BY position
      `,
    });

    const writes = SqlSchema.findAll({
      Request: Schema.Void,
      Result: WriteRow,
      execute: () => sql`SELECT source, key, version FROM link_writes`,
    });

    return LinkUpdateStore.of({
      addMove: ({ from, to }, actor) =>
        sql`
          INSERT INTO link_moves (source, from_entry, to_entry, actor)
          VALUES (${from.source}, ${from.id}, ${to.id}, ${JSON.stringify(actor)})
        `.pipe(Effect.asVoid, Effect.orDie),
      start: sql`UPDATE link_moves SET attempts = attempts + 1`.pipe(
        Effect.andThen(Effect.all({ moves: moves(), writes: writes() })),
        Effect.map((saved) => ({
          moves: saved.moves.map(({ source, from_entry, to_entry, actor, attempts }) => ({
            from: { source, id: from_entry },
            to: { source, id: to_entry },
            actor,
            attempts,
          })),
          writes: saved.writes,
        })),
        Effect.orDie,
      ),
      startWrite: ({ source, key, version }) =>
        sql`
          INSERT INTO link_writes (source, key, version) VALUES (${source}, ${key}, ${version})
          ON CONFLICT (source, key) DO UPDATE SET version = excluded.version
        `.pipe(Effect.asVoid, Effect.orDie),
      finish: sql
        .withTransaction(Effect.andThen(sql`DELETE FROM link_moves`, sql`DELETE FROM link_writes`))
        .pipe(Effect.asVoid, Effect.orDie),
    });
  }),
);
