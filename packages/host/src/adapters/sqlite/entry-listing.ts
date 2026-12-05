import { type FilterSort, PropertyKey, PropertyValue } from "@starlight/contracts";
import type { EntryFilter, EntryPageQuery, EntryValueQuery } from "@starlight/core";
import { Effect, Schema } from "effect";
import type { SqlClient, Statement } from "effect/sql";
import { matches, splitRanking, visible } from "./conditions.ts";
import { ENTRY_COLUMNS, FoundRow, toFound } from "./entry-rows.ts";
import { containing } from "./properties.ts";
import { type Drivers, inside, type Use } from "./scope.ts";
import { joinColors } from "./swatches.ts";

const MAX_CANDIDATES = 20_000;
const MAX_VALUES = 50;

const SORTS = {
  name: { value: "sort_name", index: "entries_by_name" },
  size: { value: "size", index: "entries_by_size" },
  modifiedAt: { value: "modified_at", index: "entries_by_modified" },
};

const DIRECTIONS = {
  asc: { order: "ASC", beyond: ">" },
  desc: { order: "DESC", beyond: "<" },
};

const BY_NAME: FilterSort = { by: "name", direction: "asc" };

const ListedRow = Schema.Struct({
  ...FoundRow.fields,
  sort_value: Schema.Union([Schema.String, Schema.Number]),
  row: Schema.Number,
});

const decodeRows = Schema.decodeUnknownEffect(Schema.Array(ListedRow));

type Conditions = (use: Use) => ReadonlyArray<Statement.Fragment>;

const candidatesOf = Effect.fnUntraced(function* (
  sql: SqlClient.SqlClient,
  drivers: Drivers,
  within: EntryFilter["within"],
  conditions: Conditions,
) {
  const [beyond] = yield* sql`
    SELECT 1 FROM entries WHERE ${inside(sql, drivers, within, "find")}
    LIMIT 1 OFFSET ${MAX_CANDIDATES}
  `;
  const small = beyond === undefined;
  const rows = yield* sql<{ readonly row: number }>`
    SELECT rowid AS row FROM entries
    WHERE ${sql.and([inside(sql, drivers, within, small ? "find" : "check"), ...conditions(small ? "check" : "find")])}
    LIMIT ${MAX_CANDIDATES + 1}
  `;
  return rows.length > MAX_CANDIDATES
    ? null
    : sql`rowid IN (SELECT value FROM json_each(${JSON.stringify(rows.map(({ row }) => row))}))`;
});

export const listEntries = Effect.fnUntraced(function* (
  sql: SqlClient.SqlClient,
  drivers: Drivers,
  { group, within, where, includeHidden, sort, after, limit }: EntryPageQuery,
) {
  const { colors, others } = splitRanking(where, group === "files" && sort === null);
  const conditions: Conditions = (use) => [
    group === "folders" ? sql`kind = 'directory'` : sql`kind != 'directory'`,
    visible(sql, includeHidden),
    ...others.map((each) => matches(sql, drivers, each, use)),
  ];
  const { by, direction } = sort === null || (group === "folders" && sort.by === "size") ? BY_NAME : sort;
  const { order, beyond } = DIRECTIONS[direction];
  const value = sql(colors ? "relevance" : SORTS[by].value);
  const index = sql(group === "folders" ? "folders_by_id" : SORTS[by].index);
  const scope = inside(sql, drivers, within, group === "folders" ? "find" : "check");
  const candidates = group === "folders" ? null : yield* candidatesOf(sql, drivers, within, conditions);
  const ordered = candidates ? sql.literal("") : sql`INDEXED BY ${index}`;
  const rows = yield* sql`
    SELECT source, ${sql.literal(ENTRY_COLUMNS)}, ${value} AS sort_value, entries.rowid AS row
    FROM entries ${colors ? joinColors(sql, colors, candidates) : ordered}
    WHERE ${sql.and([
      ...(candidates ? [candidates] : [scope, ...conditions("check")]),
      ...(after
        ? [sql`(${value}, entries.rowid) ${sql.literal(beyond)} (${after.value}, ${after.row})`]
        : []),
    ])}
    ORDER BY ${value} ${sql.literal(order)}, entries.rowid ${sql.literal(order)}
    LIMIT ${limit + 1}
  `.pipe(Effect.flatMap(decodeRows));
  const listed = rows.slice(0, limit);
  const last = listed.at(-1);
  return {
    entries: listed.map(toFound),
    next: last && rows.length > limit ? { value: last.sort_value, row: last.row } : null,
  };
});

const matchingFiles = (
  sql: SqlClient.SqlClient,
  drivers: Drivers,
  { within, where, includeHidden }: EntryFilter,
) =>
  candidatesOf(sql, drivers, within, (use) => [
    visible(sql, includeHidden),
    ...(where ? [matches(sql, drivers, where, use)] : []),
  ]);

export const presentProperties = Effect.fnUntraced(function* (
  sql: SqlClient.SqlClient,
  drivers: Drivers,
  filter: EntryFilter,
) {
  const candidates = yield* matchingFiles(sql, drivers, filter);
  const found = yield* candidates
    ? sql<{ readonly key: string }>`
        SELECT DISTINCT key FROM properties
        WHERE file_id IN (SELECT file_id FROM entries WHERE ${candidates})
      `
    : sql<{ readonly key: string }>`
        SELECT known.value AS key FROM json_each(${JSON.stringify(PropertyKey.literals)}) AS known
        WHERE EXISTS (SELECT 1 FROM properties WHERE properties.key = known.value)
      `;
  const keys = new Set(found.map(({ key }) => key));
  return PropertyKey.literals.filter((key) => keys.has(key));
});

const ValueRow = Schema.Struct({ value: PropertyValue });

const decodeValues = Schema.decodeUnknownEffect(Schema.Array(ValueRow));

export const propertyValues = Effect.fnUntraced(function* (
  sql: SqlClient.SqlClient,
  drivers: Drivers,
  { key, text, ...filter }: EntryValueQuery,
) {
  const candidates = yield* matchingFiles(sql, drivers, filter);
  const rows = yield* sql`
    SELECT value FROM properties
    WHERE ${sql.and([
      ...(candidates
        ? [sql`file_id IN (SELECT file_id FROM entries WHERE ${candidates})`, sql`+key = ${key}`]
        : [sql`key = ${key}`]),
      ...(text === "" ? [] : [containing(sql, text)]),
    ])}
    GROUP BY value
    ORDER BY count(*) DESC, value
    LIMIT ${MAX_VALUES}
  `.pipe(Effect.flatMap(decodeValues));
  return rows.map(({ value }) => value);
});
