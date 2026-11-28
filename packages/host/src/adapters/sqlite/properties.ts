import type { RangeField, Trait } from "@starlight/contracts";
import type { FactName, StoredFact } from "@starlight/core";
import { Effect, Record } from "effect";
import type { SqlClient, Statement } from "effect/sql";

type FileProperty = Trait | Extract<RangeField, "width" | "height" | "duration">;

const PROPERTIES = {
  dimensions: { key: "property.key", value: "property.value" },
  duration: { key: "fact", value: "property.value" },
  traits: { key: "property.value ->> 'key'", value: "property.value ->> 'value'" },
} satisfies Partial<Record<FactName, { readonly key: string; readonly value: string }>>;

type DescriptiveFact = keyof typeof PROPERTIES;

const isDescriptive = (fact: FactName): fact is DescriptiveFact => Object.hasOwn(PROPERTIES, fact);

const insertProperties = (sql: SqlClient.SqlClient, fact: DescriptiveFact, files: Statement.Fragment) => {
  const { key, value } = PROPERTIES[fact];
  return sql`
    INSERT INTO properties (file_id, fact, key, value)
    SELECT file_id, fact, ${sql.literal(key)}, ${sql.literal(value)}
    FROM facts, json_each(facts.value) AS property
    WHERE fact = ${fact} AND ${files} AND property.value IS NOT NULL
  `;
};

export const backfillProperties = (sql: SqlClient.SqlClient) =>
  Effect.forEach(Record.keys(PROPERTIES), (fact) => insertProperties(sql, fact, sql`TRUE`), {
    discard: true,
  });

export const replaceProperties = (
  sql: SqlClient.SqlClient,
  fact: FactName,
  facts: ReadonlyArray<StoredFact>,
) => {
  if (!isDescriptive(fact)) return Effect.void;
  const files = sql`file_id IN ${sql.in(facts.map(({ fileId }) => fileId))}`;
  return Effect.andThen(
    sql`DELETE FROM properties WHERE ${files} AND fact = ${fact}`,
    insertProperties(sql, fact, files),
  );
};

export const withProperty = (sql: SqlClient.SqlClient, key: FileProperty, matching: Statement.Fragment) =>
  sql`file_id IN (SELECT file_id FROM properties WHERE key = ${key} AND ${matching})`;
