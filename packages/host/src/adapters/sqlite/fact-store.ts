import { FileId } from "@starlight/contracts";
import { FactStore, type StoredFact } from "@starlight/core";
import { Array as Arr, Effect, Layer, Schema } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";
import { batched } from "./batched.ts";
import { replaceProperties } from "./properties.ts";
import { replaceSwatches } from "./swatches.ts";

const Row = Schema.Struct({
  file_id: FileId,
  size: Schema.Number,
  modified_at: Schema.Number,
  version: Schema.Number,
  value: Schema.NullOr(Schema.String),
});

const toFact = (row: typeof Row.Type): StoredFact => ({
  fileId: row.file_id,
  size: row.size,
  modifiedAt: row.modified_at,
  version: row.version,
  value: row.value,
});

export const SqliteFactStoreLive = Layer.effect(FactStore)(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const inBatches = batched(sql);

    const inDirectory = SqlSchema.findAll({
      Request: Schema.Struct({ source: Schema.String, fact: Schema.String, directory: Schema.String }),
      Result: Row,
      execute: ({ source, fact, directory }) => sql`
        SELECT f.file_id, f.size, f.modified_at, f.version, f.value
        FROM facts f JOIN entries e ON e.file_id = f.file_id
        WHERE e.source = ${source} AND e.parent = ${directory} AND f.fact = ${fact}
      `,
    });

    const ofFiles = SqlSchema.findAll({
      Request: Schema.Struct({ fact: Schema.String, fileIds: Schema.fromJsonString(Schema.Array(FileId)) }),
      Result: Row,
      execute: ({ fact, fileIds }) => sql`
        SELECT file_id, size, modified_at, version, value FROM facts
        WHERE fact = ${fact} AND file_id IN (SELECT value FROM json_each(${fileIds}))
      `,
    });

    return FactStore.of({
      inDirectory: (scope, directory) =>
        inDirectory({ ...scope, directory }).pipe(
          Effect.map((rows) => rows.map(toFact)),
          Effect.orDie,
        ),
      ofFiles: (fact, fileIds) =>
        ofFiles({ fact, fileIds }).pipe(
          Effect.map((rows) => rows.map(toFact)),
          Effect.orDie,
        ),
      save: (fact, facts) =>
        inBatches(facts, (batch) =>
          Effect.gen(function* () {
            yield* sql`
              INSERT INTO facts ${sql.insert(
                Arr.map(batch, (stored) => ({
                  file_id: stored.fileId,
                  fact,
                  size: stored.size,
                  modified_at: stored.modifiedAt,
                  version: stored.version,
                  value: stored.value,
                })),
              )}
              ON CONFLICT (file_id, fact) DO UPDATE SET
                size = excluded.size,
                modified_at = excluded.modified_at,
                version = excluded.version,
                value = excluded.value
            `;
            yield* replaceProperties(sql, fact, batch);
            if (fact === "palette") yield* replaceSwatches(sql, batch);
          }),
        ),
      remove: (fileIds) =>
        inBatches(fileIds, (batch) =>
          Effect.all([
            sql`DELETE FROM facts WHERE file_id IN ${sql.in(batch)}`,
            sql`DELETE FROM properties WHERE file_id IN ${sql.in(batch)}`,
            sql`DELETE FROM swatches WHERE file_id IN ${sql.in(batch)}`,
          ]),
        ),
    });
  }),
);
