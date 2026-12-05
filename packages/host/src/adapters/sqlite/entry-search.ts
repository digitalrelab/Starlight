import type { EntryQuery } from "@starlight/core";
import { Array as Arr, Effect, Schema } from "effect";
import type { SqlClient } from "effect/sql";
import { matches, splitRanking, visible } from "./conditions.ts";
import { ENTRY_COLUMNS, FoundRow, toFound } from "./entry-rows.ts";
import { matchName } from "./entry-words.ts";
import { type Drivers, inside } from "./scope.ts";
import { joinColors } from "./swatches.ts";

const decodeRows = Schema.decodeUnknownEffect(Schema.Array(FoundRow));

export const searchEntries = (
  sql: SqlClient.SqlClient,
  drivers: Drivers,
  { text, where, within, includeHidden, limit }: EntryQuery,
) => {
  const name = text === "" ? null : matchName(sql, text);
  const { colors, others } = splitRanking(where, name === null);
  return sql`
    SELECT source, ${sql.literal(ENTRY_COLUMNS)}
    FROM entries ${colors ? joinColors(sql, colors, null) : sql.literal("")}
    WHERE ${sql.and([
      visible(sql, includeHidden),
      ...(name ? [name.matching] : []),
      ...(within ? [inside(sql, drivers, within, "find")] : []),
      ...others.map((each) => matches(sql, drivers, each, "find")),
    ])}
    ORDER BY ${name?.order ?? (colors ? sql`relevance` : sql`modified_at DESC`)}
    LIMIT ${limit}
  `.pipe(Effect.flatMap(decodeRows), Effect.map(Arr.map(toFound)));
};
