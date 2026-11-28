import { type FilterSort, PropertyKey } from "@starlight/contracts";
import type { EntryFilter, EntryListing } from "@starlight/core";
import { Effect, Schema } from "effect";
import type { SqlClient, Statement } from "effect/sql";
import { matches, requirementsOf, visible } from "./conditions.ts";
import { ENTRY_COLUMNS, FoundRow, toFound } from "./entry-rows.ts";
import { inside, insideUnindexed } from "./scope.ts";
import { rankedByColor } from "./swatches.ts";

const MAX_CANDIDATES = 20_000;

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

interface Route {
  readonly from: Statement.Fragment;
  readonly conditions: ReadonlyArray<Statement.Fragment>;
}

export const makeEntryListing = (sql: SqlClient.SqlClient) => {
  const candidatesOf = Effect.fnUntraced(function* (
    within: EntryFilter["within"],
    conditions: Route["conditions"],
  ) {
    const scope = yield* sql`
      SELECT 1 FROM entries INDEXED BY entries_by_parent WHERE ${inside(sql, within)}
      LIMIT 1 OFFSET ${MAX_CANDIDATES}
    `;
    const route: Route =
      scope.length === 0
        ? {
            from: sql`entries INDEXED BY entries_by_parent`,
            conditions: [inside(sql, within), ...conditions],
          }
        : { from: sql`entries`, conditions: [insideUnindexed(sql, within), ...conditions] };
    const rows = yield* sql<{ readonly row: number }>`
      SELECT rowid AS row FROM ${route.from}
      WHERE ${sql.and(route.conditions)}
      LIMIT ${MAX_CANDIDATES + 1}
    `;
    return rows.length > MAX_CANDIDATES
      ? null
      : sql`SELECT value FROM json_each(${JSON.stringify(rows.map(({ row }) => row))})`;
  });

  const list = Effect.fnUntraced(function* (query: EntryListing) {
    const { group, within, where, includeHidden, sort, after, limit } = query;
    const required = requirementsOf(where);
    const ranking =
      group === "files" && sort === null ? required.find((each) => each._tag === "Color") : undefined;
    const conditions = [
      group === "folders" ? sql`kind = 'directory'` : sql`kind != 'directory'`,
      visible(sql, includeHidden),
      ...required.filter((each) => each !== ranking).map((each) => matches(sql, each)),
    ];
    const { by, direction } = sort === null || (group === "folders" && sort.by === "size") ? BY_NAME : sort;
    const { order, beyond } = DIRECTIONS[direction];

    const routeOf = Effect.fnUntraced(function* () {
      if (ranking) {
        return {
          from: sql`entries JOIN (${rankedByColor(sql, ranking.color)}) AS colored USING (file_id)`,
          conditions: [insideUnindexed(sql, within), ...conditions],
        };
      }
      if (group === "folders") {
        return {
          from: sql`entries INDEXED BY folders_by_parent`,
          conditions: [inside(sql, within), ...conditions],
        };
      }
      const candidates = yield* candidatesOf(within, conditions);
      return candidates
        ? { from: sql`entries`, conditions: [sql`rowid IN (${candidates})`] }
        : {
            from: sql`entries INDEXED BY ${sql(SORTS[by].index)}`,
            conditions: [insideUnindexed(sql, within), ...conditions],
          };
    });

    const route: Route = yield* routeOf();
    const value = sql(ranking ? "relevance" : SORTS[by].value);
    const rows = yield* sql`
      SELECT source, ${sql.literal(ENTRY_COLUMNS)}, ${value} AS sort_value, entries.rowid AS row
      FROM ${route.from}
      WHERE ${sql.and([
        ...route.conditions,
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

  const presentProperties = Effect.fnUntraced(function* ({ within, where, includeHidden }: EntryFilter) {
    const candidates = yield* candidatesOf(within, [
      visible(sql, includeHidden),
      ...(where ? [matches(sql, where)] : []),
    ]);
    const found = yield* candidates
      ? sql<{ readonly key: string }>`
          SELECT DISTINCT key FROM properties
          WHERE file_id IN (SELECT file_id FROM entries WHERE rowid IN (${candidates}))
        `
      : sql<{ readonly key: string }>`
          SELECT known.value AS key FROM json_each(${JSON.stringify(PropertyKey.literals)}) AS known
          WHERE EXISTS (SELECT 1 FROM properties WHERE properties.key = known.value)
        `;
    const keys = new Set(found.map(({ key }) => key));
    return PropertyKey.literals.filter((key) => keys.has(key));
  });

  return { list, presentProperties };
};
