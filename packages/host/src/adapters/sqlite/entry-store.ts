import { EntryId, EntryKind, EntryRef, FileId, SearchQuery, SourceId, SourceKey } from "@starlight/contracts";
import { EntryStore, type FoundEntry, type StoredEntry, type UncatalogedEntry } from "@starlight/core";
import { Array as Arr, Effect, Layer, Option, Schema } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";
import { BATCH_SIZE, batched } from "./batched.ts";
import { matches, requirementsOf } from "./conditions.ts";
import { matchName, wordsOf } from "./entry-words.ts";
import { rankedByColor } from "./swatches.ts";

const Row = Schema.Struct({
  id: EntryId,
  key: SourceKey,
  name: Schema.String,
  kind: EntryKind,
  size: Schema.Number,
  created_at: Schema.Number,
  modified_at: Schema.Number,
  hidden: Schema.BooleanFromBit,
  ignored: Schema.BooleanFromBit,
  file_id: Schema.NullOr(FileId),
});

const COLUMNS = "id, key, name, kind, size, created_at, modified_at, hidden, ignored, file_id";

const toEntry = (row: typeof Row.Type): StoredEntry => ({
  id: row.id,
  key: row.key,
  name: row.name,
  kind: row.kind,
  size: row.size,
  createdAt: row.created_at,
  modifiedAt: row.modified_at,
  hidden: row.hidden,
  ignored: row.ignored,
  fileId: row.file_id,
});

const Found = Schema.Struct({ ...Row.fields, source: SourceId });

const toFound = (row: typeof Found.Type): FoundEntry => ({ ...toEntry(row), source: row.source });

const Uncataloged = Schema.Struct({ ...Row.fields, parent: EntryId, cataloged: Schema.Number });

const Removed = Schema.Struct({ file_id: Schema.NullOr(FileId) });

export const SqliteEntryStoreLive = Layer.effect(EntryStore)(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const visible = (includeHidden: boolean) =>
      includeHidden ? sql`ignored = 0` : sql`ignored = 0 AND concealed = 0`;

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
      Result: Row,
      execute: ({ source, id }) =>
        sql`SELECT ${sql.literal(COLUMNS)} FROM entries WHERE source = ${source} AND id = ${id}`,
    });

    const findMoved = SqlSchema.findOneOption({
      Request: Schema.Struct({ source: Schema.String, from: Schema.String }),
      Result: Row,
      execute: ({ source, from }) => sql`
        SELECT ${sql.literal(COLUMNS)} FROM entries
        WHERE (source, file_id, created_at) = (
          SELECT source, file_id, created_at FROM former_paths WHERE source = ${source} AND id = ${from}
        )
      `,
    });

    const children = SqlSchema.findAll({
      Request: Schema.Struct({ source: Schema.String, directory: Schema.String }),
      Result: Row,
      execute: ({ source, directory }) =>
        sql`SELECT ${sql.literal(COLUMNS)} FROM entries WHERE source = ${source} AND parent = ${directory}`,
    });

    const withKeys = SqlSchema.findAll({
      Request: Schema.Struct({ source: Schema.String, keys: Schema.Array(Schema.String) }),
      Result: Row,
      execute: ({ source, keys }) => sql`
        SELECT ${sql.literal(COLUMNS)} FROM entries
        WHERE source = ${source} AND file_id IS NOT NULL AND key IN ${sql.in(keys)}
      `,
    });

    const visibleWithKey = SqlSchema.findAll({
      Request: Schema.Struct({ source: Schema.String, key: Schema.String }),
      Result: Row,
      execute: ({ source, key }) => sql`
        SELECT ${sql.literal(COLUMNS)} FROM entries
        WHERE source = ${source} AND key = ${key} AND ${visible(false)}
      `,
    });

    const inside = (roots: ReadonlyArray<typeof EntryRef.Encoded>) => sql`
      (source, parent) IN (
        WITH RECURSIVE folders (source, id) AS (
          SELECT value ->> 'source', value ->> 'id' FROM json_each(${JSON.stringify(roots)})
          UNION
          SELECT entries.source, entries.id
          FROM entries JOIN folders ON entries.source = folders.source AND entries.parent = folders.id
          WHERE entries.kind = 'directory'
        )
        SELECT source, id FROM folders
      )
    `;

    const search = SqlSchema.findAll({
      Request: Schema.Struct({
        ...SearchQuery.fields,
        within: Schema.NullOr(Schema.Array(EntryRef)),
      }),
      Result: Found,
      execute: ({ text, where, within, includeHidden, limit }) => {
        const name = text === "" ? null : matchName(sql, text);
        const required = where ? requirementsOf(where) : [];
        const ranking = name ? undefined : required.find((each) => each._tag === "Color");
        return sql`
          SELECT source, ${sql.literal(COLUMNS)}
          FROM entries ${ranking ? sql`JOIN (${rankedByColor(sql, ranking.color)}) AS colored USING (file_id)` : sql.literal("")}
          WHERE ${sql.and([
            visible(includeHidden),
            ...(name ? [name.matching] : []),
            ...(within ? [inside(within)] : []),
            ...required.filter((each) => each !== ranking).map((each) => matches(sql, each)),
          ])}
          ORDER BY ${name?.order ?? (ranking ? sql`colored.relevance` : sql`modified_at DESC`)}
          LIMIT ${limit}
        `;
      },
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
        SELECT parent, cataloged, ${sql.literal(COLUMNS)} FROM entries
        WHERE source = ${source} AND kind = 'file' AND ignored = 0 AND concealed = 0 AND cataloged < ${version}
        ${after ? sql`AND (cataloged, parent, id) > (${after.cataloged}, ${after.parent}, ${after.id})` : sql.literal("")}
        ORDER BY cataloged, parent, id
        LIMIT ${limit}
      `,
    });

    const remove = SqlSchema.findAll({
      Request: Schema.Struct({
        source: Schema.String,
        ids: Schema.Array(Schema.String),
        keep: Schema.Array(Schema.String),
      }),
      Result: Removed,
      execute: ({ source, ids, keep }) => sql`
        WITH RECURSIVE doomed (id) AS (
          SELECT id FROM entries WHERE source = ${source} AND id IN ${sql.in(ids)}
          UNION
          SELECT entries.id FROM entries JOIN doomed ON entries.parent = doomed.id
          WHERE entries.source = ${source} ${keep.length === 0 ? sql.literal("") : sql`AND doomed.id NOT IN ${sql.in(keep)}`}
        )
        DELETE FROM entries WHERE source = ${source} AND id IN (SELECT id FROM doomed)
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
            if (fileIds.length > 0) {
              const moved = sql`file_id IN ${sql.in(fileIds)} AND NOT (source = ${source} AND id IN ${ids})`;
              yield* sql`
                INSERT OR REPLACE INTO former_paths (source, id, file_id, created_at)
                SELECT source, id, file_id, created_at FROM entries WHERE ${moved}
              `;
              yield* sql`DELETE FROM entries WHERE ${moved}`;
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
                  file_id: entry.fileId,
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
            const concealing = batch.filter((entry) => entry.kind === "directory" && concealed(entry));
            if (concealing.length > 0) {
              yield* sql`
                WITH RECURSIVE below (id) AS (
                  SELECT id FROM entries WHERE source = ${source} AND parent IN ${sql.in(concealing.map((entry) => entry.id))}
                  UNION
                  SELECT entries.id FROM entries JOIN below ON entries.parent = below.id WHERE entries.source = ${source}
                )
                UPDATE entries SET concealed = 1 WHERE source = ${source} AND id IN (SELECT id FROM below)
              `;
            }
          }),
        ),
      search: (query) => search(query).pipe(Effect.map(Arr.map(toFound)), Effect.orDie),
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
