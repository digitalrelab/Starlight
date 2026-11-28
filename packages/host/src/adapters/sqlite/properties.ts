import type { PropertyKey, PropertyValue } from "@starlight/contracts";
import type { FactName, NewFact } from "@starlight/core";
import { Array as Arr, Effect } from "effect";
import type { SqlClient, Statement } from "effect/sql";
import { BATCH_SIZE } from "./batched.ts";

export const storable = (value: PropertyValue) => (typeof value === "boolean" ? Number(value) : value);

export const replaceProperties = (
  sql: SqlClient.SqlClient,
  fact: FactName,
  facts: ReadonlyArray<NewFact>,
) => {
  const rows = facts.flatMap(({ fileId, properties }) =>
    properties.map(({ key, value }) => ({ file_id: fileId, fact, key, value: storable(value) })),
  );
  return Effect.andThen(
    sql`DELETE FROM properties WHERE file_id IN ${sql.in(facts.map(({ fileId }) => fileId))} AND fact = ${fact}`,
    Effect.forEach(
      Arr.chunksOf(rows, BATCH_SIZE),
      (batch) => sql`INSERT INTO properties ${sql.insert(batch)} ON CONFLICT DO NOTHING`,
      { discard: true },
    ),
  );
};

export const withProperty = (sql: SqlClient.SqlClient, key: PropertyKey, matching: Statement.Fragment) =>
  sql`file_id IN (SELECT file_id FROM properties WHERE key = ${key} AND ${matching})`;
