import {
  type Condition,
  extensionsOf,
  FileKind,
  type ItemKind,
  type RangeField,
  type Trait,
} from "@starlight/contracts";
import type { SqlClient, Statement } from "effect/sql";
import { withColor } from "./swatches.ts";

type FileProperty = Trait | Extract<RangeField, "width" | "height" | "duration">;

type RangeCondition = Extract<Condition, { readonly _tag: "Range" }>;

const KNOWN_EXTENSIONS = FileKind.literals.flatMap(extensionsOf);

const isFileKind = (kind: ItemKind): kind is FileKind => kind !== "folder";

const ofKind = (sql: SqlClient.SqlClient, kinds: ReadonlyArray<ItemKind>) => {
  const extensions = kinds.filter(isFileKind).flatMap(extensionsOf);
  return sql.or([
    ...(kinds.includes("folder") ? [sql`kind = 'directory'`] : []),
    ...(extensions.length > 0 ? [sql`(kind != 'directory' AND extension IN ${sql.in(extensions)})`] : []),
    ...(kinds.includes("other")
      ? [sql`(kind != 'directory' AND extension NOT IN ${sql.in(KNOWN_EXTENSIONS)})`]
      : []),
  ]);
};

const withProperty = (sql: SqlClient.SqlClient, key: FileProperty, matching: Statement.Fragment) =>
  sql`file_id IN (SELECT file_id FROM properties WHERE key = ${key} AND ${matching})`;

const inRange = (sql: SqlClient.SqlClient, { field, min, max }: RangeCondition) => {
  const between = (column: string) =>
    sql.and([
      ...(min === null ? [] : [sql`${sql.literal(column)} >= ${min}`]),
      ...(max === null ? [] : [sql`${sql.literal(column)} <= ${max}`]),
    ]);
  switch (field) {
    case "size":
      return sql`(kind != 'directory' AND ${between("size")})`;
    case "createdAt":
      return between("created_at");
    case "modifiedAt":
      return between("modified_at");
    default:
      return withProperty(sql, field, between("value"));
  }
};

export const matches = (sql: SqlClient.SqlClient, condition: Condition): Statement.Fragment => {
  switch (condition._tag) {
    case "Kind":
      return ofKind(sql, condition.kinds);
    case "Range":
      return inRange(sql, condition);
    case "Trait":
      return withProperty(sql, condition.trait, sql`value = 1`);
    case "Color":
      return withColor(sql, condition.color);
    case "And":
      return sql.and(condition.conditions.map((each) => matches(sql, each)));
    case "Or":
      return sql.or(condition.conditions.map((each) => matches(sql, each)));
    case "Not":
      return sql`(${matches(sql, condition.condition)}) IS NOT TRUE`;
  }
};

export const requirementsOf = (condition: Condition): ReadonlyArray<Condition> =>
  condition._tag === "And" ? condition.conditions.flatMap(requirementsOf) : [condition];
