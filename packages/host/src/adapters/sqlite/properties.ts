import type { PropertyKey, PropertyValue } from "@starlight/contracts";
import type { FactName, NewFact } from "@starlight/core";
import { Effect } from "effect";
import type { SqlClient, Statement } from "effect/sql";
import { insertRows } from "./batched.ts";
import type { Use } from "./scope.ts";

export const storable = (value: PropertyValue) => (typeof value === "boolean" ? Number(value) : value);

export const containing = (sql: SqlClient.SqlClient, text: string) =>
  sql`instr(lower(value), lower(${text})) > 0`;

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
    insertRows(sql, "properties", rows),
  );
};

export const withProperty = (
  sql: SqlClient.SqlClient,
  key: PropertyKey,
  matching: Statement.Fragment,
  use: Use,
) =>
  use === "find"
    ? sql`file_id IN (SELECT file_id FROM properties WHERE key = ${key} AND ${matching})`
    : sql`EXISTS (
        SELECT 1 FROM properties
        WHERE properties.file_id = entries.file_id AND +properties.key = ${key} AND ${matching}
      )`;
