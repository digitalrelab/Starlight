import type { EntryRef } from "@starlight/contracts";
import type { SourceDrivers } from "@starlight/core";
import type { SqlClient } from "effect/sql";
import { startsWith } from "./prefix.ts";

export type Use = "find" | "check";

export type Drivers = SourceDrivers["Service"];

export const inside = (
  sql: SqlClient.SqlClient,
  drivers: Drivers,
  roots: ReadonlyArray<EntryRef>,
  use: Use,
) => {
  const [source, id] = use === "find" ? ["source", "id"] : ["+source", "+id"];
  const ranges = roots.flatMap((root) => {
    const driver = drivers.get(root.source);
    if (!driver) return [];
    const below = startsWith(sql, sql.literal(id), driver.prefixBelow(root.id));
    return [sql`(${sql.literal(source)} = ${root.source} AND ${below})`];
  });
  return ranges.length > 0 ? sql.or(ranges) : sql`0`;
};
