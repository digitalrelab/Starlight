import { type Condition, extensionsOf, FileKind, type ItemKind } from "@starlight/contracts";
import type { SqlClient, Statement } from "effect/sql";
import { storable, withProperty } from "./properties.ts";
import { inside, type Use } from "./scope.ts";
import { withColor } from "./swatches.ts";

export const visible = (sql: SqlClient.SqlClient, includeHidden: boolean) =>
  includeHidden ? sql`ignored = 0` : sql`ignored = 0 AND concealed = 0`;

type RangeCondition = Extract<Condition, { readonly _tag: "Range" }>;

const KNOWN_EXTENSIONS = FileKind.literals.flatMap(extensionsOf);

const isFileKind = (kind: ItemKind): kind is FileKind => kind !== "folder";

const exceptFolders = (sql: SqlClient.SqlClient, matching: Statement.Fragment) =>
  sql`(kind != 'directory' AND ${matching})`;

const ofKind = (sql: SqlClient.SqlClient, kinds: ReadonlyArray<ItemKind>) => {
  const extensions = kinds.filter(isFileKind).flatMap(extensionsOf);
  return sql.or([
    ...(kinds.includes("folder") ? [sql`kind = 'directory'`] : []),
    ...(extensions.length > 0 ? [exceptFolders(sql, sql`extension IN ${sql.in(extensions)}`)] : []),
    ...(kinds.includes("other")
      ? [exceptFolders(sql, sql`extension NOT IN ${sql.in(KNOWN_EXTENSIONS)}`)]
      : []),
  ]);
};

const inRange = (sql: SqlClient.SqlClient, { field, min, max }: RangeCondition, use: Use) => {
  const between = (column: string) =>
    sql.and([
      ...(min === null ? [] : [sql`${sql.literal(column)} >= ${min}`]),
      ...(max === null ? [] : [sql`${sql.literal(column)} <= ${max}`]),
    ]);
  switch (field) {
    case "size":
      return exceptFolders(sql, between("size"));
    case "createdAt":
      return between("created_at");
    case "modifiedAt":
      return between("modified_at");
    default:
      return withProperty(sql, field, between("value"), use);
  }
};

export const matches = (sql: SqlClient.SqlClient, condition: Condition, use: Use): Statement.Fragment => {
  switch (condition._tag) {
    case "Kind":
      return ofKind(sql, condition.kinds);
    case "Range":
      return inRange(sql, condition, use);
    case "Equals":
      return withProperty(sql, condition.field, sql`value = ${storable(condition.value)}`, use);
    case "Contains":
      return withProperty(sql, condition.field, sql`instr(lower(value), lower(${condition.text})) > 0`, use);
    case "Color":
      return withColor(sql, condition.color, use);
    case "Folder":
      return inside(sql, condition.folders, use);
    case "And":
      return sql.and(condition.conditions.map((each) => matches(sql, each, use)));
    case "Or":
      return sql.or(condition.conditions.map((each) => matches(sql, each, use)));
    case "Not":
      return sql`(${matches(sql, condition.condition, "check")}) IS NOT TRUE`;
  }
};

const requirementsOf = (condition: Condition): ReadonlyArray<Condition> =>
  condition._tag === "And" ? condition.conditions.flatMap(requirementsOf) : [condition];

export const splitRanking = (where: Condition | null, ranks: boolean) => {
  const required = where ? requirementsOf(where) : [];
  const ranking = ranks ? required.find((each) => each._tag === "Color") : undefined;
  return { ranking, others: required.filter((each) => each !== ranking) };
};
