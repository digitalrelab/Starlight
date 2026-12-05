import type { SqlClient, Statement } from "effect/sql";

const successor = (text: string) =>
  text.slice(0, -1) + String.fromCharCode(text.charCodeAt(text.length - 1) + 1);

export const startsWith = (sql: SqlClient.SqlClient, column: Statement.Fragment, prefix: string) =>
  sql`${column} >= ${prefix} AND ${column} < ${successor(prefix)}`;
