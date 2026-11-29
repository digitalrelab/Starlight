import type { EntryRef } from "@starlight/contracts";
import type { SqlClient } from "effect/sql";

export type Use = "find" | "check";

export const inside = (sql: SqlClient.SqlClient, roots: ReadonlyArray<EntryRef>, use: Use) => sql`
  ${use === "find" ? sql`(source, parent)` : sql`(+source, +parent)`} IN (
    WITH RECURSIVE folders (source, id) AS (
      SELECT value ->> 'source', value ->> 'id' FROM json_each(${JSON.stringify(roots)})
      UNION
      SELECT entries.source, entries.id
      FROM entries JOIN folders ON entries.source = folders.source AND entries.parent = folders.id
      WHERE entries.kind = 'directory'
    )
    SELECT source, id FROM folders
  )
`;
