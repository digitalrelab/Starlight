import { EntryId, FileId, SourceId } from "@starlight/contracts";
import {
  EntryStore,
  sameIdentity,
  SourceDrivers,
  type SourceIdentity,
  type StoredEntry,
  type UncatalogedEntry,
} from "@starlight/core";
import { Array as Arr, Effect, Layer, Option, Schema } from "effect";
import { SqlClient, SqlSchema, type Statement } from "effect/sql";
import { BATCH_SIZE, batched } from "./batched.ts";
import { visible } from "./conditions.ts";
import { listEntries, presentProperties, propertyValues } from "./entry-listing.ts";
import { ENTRY_COLUMNS, EntryRow, toEntry } from "./entry-rows.ts";
import { searchEntries } from "./entry-search.ts";
import { wordsOf } from "./entry-words.ts";
import { sortNameOf } from "./sort-name.ts";

const Uncataloged = Schema.Struct({ ...EntryRow.fields, parent: EntryId, cataloged: Schema.Number });

type Owner = SourceIdentity & Pick<StoredEntry, "id" | "fileId">;

const Removed = Schema.Struct({ file_id: Schema.NullOr(FileId) });

export const SqliteEntryStoreLive = Layer.effect(EntryStore)(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const drivers = yield* SourceDrivers;
    const inBatches = batched(sql);

    const roots = SqlSchema.findAll({
      Request: Schema.Void,
      Result: Schema.Struct({ source: SourceId, id: EntryId }),
      execute: () => sql`
        SELECT source, parent AS id FROM (SELECT DISTINCT source, parent FROM entries) AS parents
        WHERE NOT EXISTS (SELECT 1 FROM entries WHERE entries.source = parents.source AND entries.id = parents.parent)
      `,
    });

    const find = SqlSchema.findOneOption({
      Request: Schema.Struct({ source: Schema.String, id: Schema.String }),
      Result: EntryRow,
      execute: ({ source, id }) =>
        sql`SELECT ${sql.literal(ENTRY_COLUMNS)} FROM entries WHERE source = ${source} AND id = ${id}`,
    });

    const findMoved = SqlSchema.findOneOption({
      Request: Schema.Struct({ source: Schema.String, from: Schema.String }),
      Result: EntryRow,
      execute: ({ source, from }) => sql`
        SELECT ${sql.literal(ENTRY_COLUMNS)} FROM entries
        WHERE (source, file_id, created_at) = (
          SELECT source, file_id, created_at FROM former_paths WHERE source = ${source} AND id = ${from}
        )
      `,
    });

    const children = SqlSchema.findAll({
      Request: Schema.Struct({ source: Schema.String, directory: Schema.String }),
      Result: EntryRow,
      execute: ({ source, directory }) =>
        sql`SELECT ${sql.literal(ENTRY_COLUMNS)} FROM entries WHERE source = ${source} AND parent = ${directory}`,
    });

    const withKeys = SqlSchema.findAll({
      Request: Schema.Struct({ source: Schema.String, keys: Schema.Array(Schema.String) }),
      Result: EntryRow,
      execute: ({ source, keys }) => sql`
        SELECT ${sql.literal(ENTRY_COLUMNS)} FROM entries
        WHERE source = ${source} AND file_id IS NOT NULL AND key IN ${sql.in(keys)}
      `,
    });

    const visibleWithKey = SqlSchema.findAll({
      Request: Schema.Struct({ source: Schema.String, key: Schema.String }),
      Result: EntryRow,
      execute: ({ source, key }) => sql`
        SELECT ${sql.literal(ENTRY_COLUMNS)} FROM entries
        WHERE source = ${source} AND key = ${key} AND ${visible(sql, false)}
      `,
    });

    const uncataloged = SqlSchema.findAll({
      Request: Schema.Struct({
        source: Schema.String,
        version: Schema.Number,
        after: Schema.NullOr(
          Schema.Struct({ cataloged: Schema.Number, parent: Schema.String, id: Schema.String }),
        ),
        limit: Schema.Number,
      }),
      Result: Uncataloged,
      execute: ({ source, version, after, limit }) => sql`
        SELECT parent, cataloged, ${sql.literal(ENTRY_COLUMNS)} FROM entries
        WHERE source = ${source} AND kind = 'file' AND ignored = 0 AND concealed = 0 AND cataloged < ${version}
        ${after ? sql`AND (cataloged, parent, id) > (${after.cataloged}, ${after.parent}, ${after.id})` : sql.literal("")}
        ORDER BY cataloged, parent, id
        LIMIT ${limit}
      `,
    });

    const subtrees = (source: string, ids: ReadonlyArray<string>, matching: Statement.Fragment) => sql`
      WITH RECURSIVE subtrees (id) AS (
        SELECT id FROM entries WHERE source = ${source} AND id IN ${sql.in(ids)}
        UNION
        SELECT entries.id FROM subtrees CROSS JOIN entries ON entries.parent = subtrees.id
        WHERE entries.source = ${source} AND ${matching}
      )
      SELECT id FROM subtrees
    `;

    const remove = SqlSchema.findAll({
      Request: Schema.Struct({
        source: Schema.String,
        ids: Schema.Array(Schema.String),
        keep: Schema.Array(Schema.String),
      }),
      Result: Removed,
      execute: ({ source, ids, keep }) => sql`
        DELETE FROM entries
        WHERE source = ${source} AND id IN (${subtrees(source, ids, sql`parent NOT IN ${sql.in(keep)}`)})
        RETURNING file_id
      `,
    });

    return EntryStore.of({
      roots: Effect.orDie(roots(undefined)),
      find: (source, id) => find({ source, id }).pipe(Effect.map(Option.map(toEntry)), Effect.orDie),
      findMoved: (source, from) =>
        findMoved({ source, from }).pipe(Effect.map(Option.map(toEntry)), Effect.orDie),
      children: (source, directory) =>
        children({ source, directory }).pipe(
          Effect.map((rows) => rows.map(toEntry)),
          Effect.orDie,
        ),
      withKeys: (source, keys) =>
        Effect.forEach(Arr.chunksOf(keys, BATCH_SIZE), (batch) => withKeys({ source, keys: batch })).pipe(
          Effect.map((found) => found.flat().map(toEntry)),
          Effect.orDie,
        ),
      visibleWithKey: (source, key) =>
        visibleWithKey({ source, key }).pipe(
          Effect.map((rows) => rows.map(toEntry)),
          Effect.orDie,
        ),
      save: (source, directory, entries) =>
        inBatches(entries, (batch) =>
          Effect.gen(function* () {
            const ids = sql.in(batch.map((entry) => entry.id));
            const fileIds = batch.flatMap((entry) => (entry.fileId ? [entry.fileId] : []));
            const elsewhere = yield* sql<Owner>`
              SELECT id, file_id AS fileId, key, kind, created_at AS createdAt FROM entries
              WHERE file_id IN ${sql.in(fileIds)} AND NOT (source = ${source} AND id IN ${ids})
            `;
            const owners = new Map<FileId | null, Owner>(elsewhere.map((owner) => [owner.fileId, owner]));
            const moved = new Set(
              batch.flatMap((entry) => {
                const owner = owners.get(entry.fileId);
                return owner?.id === entry.movedFrom && sameIdentity(owner, entry) ? [entry.fileId] : [];
              }),
            );
            if (moved.size > 0) {
              const former = sql`file_id IN ${sql.in([...moved])}`;
              yield* sql`
                INSERT OR REPLACE INTO former_paths (source, id, file_id, created_at)
                SELECT source, id, file_id, created_at FROM entries WHERE ${former}
              `;
              yield* sql`DELETE FROM entries WHERE ${former}`;
            }
            const [above] = yield* sql<{ readonly concealed: number }>`
              SELECT concealed FROM entries WHERE source = ${source} AND id = ${directory}
            `;
            const concealed = (entry: StoredEntry) => above?.concealed === 1 || entry.hidden;
            yield* sql`
              INSERT INTO entries ${sql.insert(
                Arr.map(batch, (entry) => ({
                  source,
                  id: entry.id,
                  parent: directory,
                  key: entry.key,
                  name: entry.name,
                  kind: entry.kind,
                  size: entry.size,
                  created_at: entry.createdAt,
                  modified_at: entry.modifiedAt,
                  hidden: entry.hidden ? 1 : 0,
                  ignored: entry.ignored ? 1 : 0,
                  concealed: concealed(entry) ? 1 : 0,
                  words: wordsOf(entry.name),
                  sort_name: sortNameOf(entry.name),
                  file_id:
                    owners.has(entry.fileId) && !moved.has(entry.fileId) ? FileId.generate() : entry.fileId,
                })),
              )}
              ON CONFLICT (source, id) DO UPDATE SET
                parent = excluded.parent,
                key = excluded.key,
                name = excluded.name,
                kind = excluded.kind,
                size = excluded.size,
                created_at = excluded.created_at,
                modified_at = excluded.modified_at,
                hidden = excluded.hidden,
                ignored = excluded.ignored,
                concealed = excluded.concealed,
                words = excluded.words,
                sort_name = excluded.sort_name,
                file_id = COALESCE(entries.file_id, excluded.file_id),
                cataloged = CASE
                  WHEN entries.size = excluded.size AND entries.modified_at = excluded.modified_at THEN entries.cataloged
                  ELSE 0
                END
            `;
            yield* sql`
              DELETE FROM former_paths
              WHERE source = ${source} AND id IN ${ids} AND created_at <> (
                SELECT created_at FROM entries
                WHERE entries.source = former_paths.source AND entries.id = former_paths.id
              )
            `;
            const concealing = batch
              .filter((entry) => entry.kind === "directory" && concealed(entry))
              .map((entry) => entry.id);
            if (concealing.length > 0) {
              yield* sql`
                UPDATE entries SET concealed = 1
                WHERE source = ${source} AND id IN (${subtrees(source, concealing, sql`concealed = 0`)})
              `;
            }
          }),
        ),
      search: (query) => Effect.orDie(searchEntries(sql, drivers, query)),
      list: (query) => Effect.orDie(listEntries(sql, drivers, query)),
      presentProperties: (filter) => Effect.orDie(presentProperties(sql, drivers, filter)),
      propertyValues: (query) => Effect.orDie(propertyValues(sql, drivers, query)),
      remove: (source, ids, keep) =>
        sql
          .withTransaction(
            Effect.forEach(Arr.chunksOf(ids, BATCH_SIZE), (batch) =>
              remove({ source, ids: batch, keep }),
            ).pipe(
              Effect.map((removed) => removed.flat().flatMap(({ file_id }) => (file_id ? [file_id] : []))),
              Effect.tap((fileIds) =>
                inBatches(
                  fileIds,
                  (batch) => sql`DELETE FROM former_paths WHERE file_id IN ${sql.in(batch)}`,
                ),
              ),
            ),
          )
          .pipe(Effect.orDie),
      uncataloged: (source, version, after, limit) =>
        uncataloged({ source, version, after, limit }).pipe(
          Effect.map((rows) =>
            rows.map((row): UncatalogedEntry => ({
              ...toEntry(row),
              parent: row.parent,
              cataloged: row.cataloged,
            })),
          ),
          Effect.orDie,
        ),
      markCataloged: (source, entries, version) =>
        inBatches(entries, (batch) =>
          Effect.forEach(
            batch,
            ({ id, size, modifiedAt }) => sql`
              UPDATE entries SET cataloged = ${version}
              WHERE source = ${source} AND id = ${id} AND size = ${size} AND modified_at = ${modifiedAt}
            `,
            { discard: true },
          ),
        ),
    });
  }),
);
