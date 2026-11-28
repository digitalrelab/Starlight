import {
  ChatId,
  EntryId,
  EntryKind,
  type EntryRef,
  ProjectId,
  SourceId,
  SourceKey,
} from "@starlight/contracts";
import { type FavoriteEntry, FavoriteStore, type StoredFavorite } from "@starlight/core";
import { Effect, Layer, Schema } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";

const EntryColumns = Schema.Struct({
  source: SourceId,
  entry: EntryId,
  key: SourceKey,
  kind: EntryKind,
  created_at: Schema.Number,
});

const COLUMNS = "source, entry, key, kind, created_at";

const Row = Schema.Union([
  Schema.Struct({ chat_id: ChatId }),
  Schema.Struct({ chat_id: Schema.Null, ...EntryColumns.fields }),
]);

const EntryRow = Schema.Struct({ project_id: ProjectId, ...EntryColumns.fields });

const toEntry = ({ source, entry, key, kind, created_at }: typeof EntryColumns.Type) => ({
  ref: { source, id: entry },
  key,
  kind,
  createdAt: created_at,
});

const toFavorite = (row: typeof Row.Type): StoredFavorite =>
  row.chat_id === null ? { _tag: "Entry", ...toEntry(row) } : { _tag: "Chat", id: row.chat_id };

const toColumns = (favorite: StoredFavorite) =>
  favorite._tag === "Chat"
    ? { chat_id: favorite.id, source: null, entry: null, key: null, kind: null, created_at: null }
    : {
        chat_id: null,
        source: favorite.ref.source,
        entry: favorite.ref.id,
        key: favorite.key,
        kind: favorite.kind,
        created_at: favorite.createdAt,
      };

export const SqliteFavoriteStoreLive = Layer.effect(FavoriteStore)(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;

    const at = (ref: EntryRef) => sql`source = ${ref.source} AND entry = ${ref.id}`;
    const matching = ({ projectId, ref }: FavoriteEntry) => sql`project_id = ${projectId} AND ${at(ref)}`;

    const list = SqlSchema.findAll({
      Request: ProjectId,
      Result: Row,
      execute: (projectId) => sql`
        SELECT chat_id, ${sql.literal(COLUMNS)} FROM favorites
        WHERE project_id = ${projectId}
        ORDER BY position
      `,
    });

    const entries = SqlSchema.findAll({
      Request: Schema.Void,
      Result: EntryRow,
      execute: () => sql`
        SELECT project_id, ${sql.literal(COLUMNS)} FROM favorites WHERE entry IS NOT NULL
      `,
    });

    return FavoriteStore.of({
      list: (projectId) =>
        list(projectId).pipe(
          Effect.map((rows) => rows.map(toFavorite)),
          Effect.orDie,
        ),
      entries: entries(undefined).pipe(
        Effect.map((rows) => rows.map((row) => ({ projectId: row.project_id, ...toEntry(row) }))),
        Effect.orDie,
      ),
      add: (projectId, favorite) => {
        const { chat_id, source, entry, key, kind, created_at } = toColumns(favorite);
        return sql`
          INSERT INTO favorites (project_id, position, chat_id, ${sql.literal(COLUMNS)})
          VALUES (
            ${projectId},
            (SELECT coalesce(max(position) + 1, 0) FROM favorites WHERE project_id = ${projectId}),
            ${chat_id}, ${source}, ${entry}, ${key}, ${kind}, ${created_at}
          )
          ON CONFLICT DO NOTHING
        `.pipe(Effect.asVoid, Effect.orDie);
      },
      remove: (projectId, target) =>
        sql`
          DELETE FROM favorites
          WHERE project_id = ${projectId}
            AND ${target._tag === "Chat" ? sql`chat_id = ${target.id}` : at(target.ref)}
        `.pipe(Effect.asVoid, Effect.orDie),
      identify: (ref, { key, kind, createdAt }) =>
        sql`
          UPDATE favorites SET key = ${key}, kind = ${kind}, created_at = ${createdAt} WHERE ${at(ref)}
        `.pipe(Effect.asVoid, Effect.orDie),
      relocate: (relocations) =>
        sql
          .withTransaction(
            Effect.forEach(
              relocations,
              ({ to, ...favorite }) => sql`
                UPDATE OR REPLACE favorites SET source = ${to.source}, entry = ${to.id}
                WHERE ${matching(favorite)}
              `,
              { discard: true },
            ),
          )
          .pipe(Effect.orDie),
      forget: (forgotten) =>
        sql
          .withTransaction(
            Effect.forEach(forgotten, (favorite) => sql`DELETE FROM favorites WHERE ${matching(favorite)}`, {
              discard: true,
            }),
          )
          .pipe(Effect.orDie),
    });
  }),
);
