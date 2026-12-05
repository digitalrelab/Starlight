import type { EntryRef } from "@starlight/contracts";
import type { SourceDrivers } from "@starlight/core";
import type { SqlClient } from "effect/sql";

export type Use = "find" | "check";

export type Drivers = SourceDrivers["Service"];

export const inside = (
  sql: SqlClient.SqlClient,
  drivers: Drivers,
  roots: ReadonlyArray<EntryRef>,
  use: Use,
) => {
  const ranges = roots.flatMap(({ source, id }) => {
    const driver = drivers.get(source);
    if (!driver) return [];
    const { from, to } = driver.descendants(id);
    return [
      use === "find"
        ? sql`(source = ${source} AND id >= ${from} AND id < ${to})`
        : sql`(+source = ${source} AND +id >= ${from} AND +id < ${to})`,
    ];
  });
  return ranges.length > 0 ? sql`(${sql.or(ranges)})` : sql`0`;
};
