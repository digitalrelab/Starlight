import type { FileId } from "@starlight/contracts";
import type { FactName } from "@starlight/core";
import { type Array as Arr, Effect, Record } from "effect";
import type { SqlClient } from "effect/sql";

const PROPERTIES = {
  dimensions: { key: "property.key", value: "property.value" },
  duration: { key: "fact", value: "property.value" },
  traits: { key: "property.value ->> 'key'", value: "property.value ->> 'value'" },
} satisfies Partial<Record<FactName, { readonly key: string; readonly value: string }>>;

type DescriptiveFact = keyof typeof PROPERTIES;

const isDescriptive = (fact: FactName): fact is DescriptiveFact => Object.hasOwn(PROPERTIES, fact);

const insertFrom = (sql: SqlClient.SqlClient, fact: DescriptiveFact) => {
  const { key, value } = PROPERTIES[fact];
  return sql`
    INSERT INTO properties (file_id, fact, key, value)
    SELECT file_id, fact, ${sql.literal(key)}, ${sql.literal(value)}
    FROM facts, json_each(facts.value) AS property
    WHERE fact = ${fact} AND property.value IS NOT NULL
  `;
};

export const backfillProperties = (sql: SqlClient.SqlClient) =>
  Effect.forEach(Record.keys(PROPERTIES), (fact) => insertFrom(sql, fact), { discard: true });

export const replaceProperties = (
  sql: SqlClient.SqlClient,
  fact: FactName,
  fileIds: Arr.NonEmptyReadonlyArray<FileId>,
) => {
  if (!isDescriptive(fact)) return Effect.void;
  const replaced = sql`file_id IN ${sql.in(fileIds)}`;
  return Effect.andThen(
    sql`DELETE FROM properties WHERE ${replaced} AND fact = ${fact}`,
    sql`${insertFrom(sql, fact)} AND ${replaced}`,
  );
};
