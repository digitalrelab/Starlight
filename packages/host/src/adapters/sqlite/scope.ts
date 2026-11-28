import type { EntryRef } from "@starlight/contracts";
import type { SqlClient } from "effect/sql";

type Roots = ReadonlyArray<EntryRef>;

const foldersIn = (sql: SqlClient.SqlClient, roots: Roots) => sql`(
  WITH RECURSIVE folders (source, id) AS (
    SELECT value ->> 'source', value ->> 'id' FROM json_each(${JSON.stringify(roots)})
    UNION
    SELECT entries.source, entries.id
    FROM entries JOIN folders ON entries.source = folders.source AND entries.parent = folders.id
    WHERE entries.kind = 'directory'
  )
  SELECT source, id FROM folders
)`;

export const inside = (sql: SqlClient.SqlClient, roots: Roots) =>
  sql`(source, parent) IN ${foldersIn(sql, roots)}`;

export const insideUnindexed = (sql: SqlClient.SqlClient, roots: Roots) =>
  sql`(+source, +parent) IN ${foldersIn(sql, roots)}`;
