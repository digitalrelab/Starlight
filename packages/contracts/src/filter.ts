import { Schema } from "effect";
import { Condition } from "./condition.ts";
import { Media } from "./media.ts";
import { PropertyKey } from "./property.ts";
import { EntryMatch } from "./search.ts";

export const FilterSort = Schema.Struct({
  by: Schema.Literals(["name", "size", "modifiedAt"]),
  direction: Schema.Literals(["asc", "desc"]),
});
export type FilterSort = typeof FilterSort.Type;

export const EntryGroup = Schema.Literals(["folders", "files"]);
export type EntryGroup = typeof EntryGroup.Type;

export const PagePosition = Schema.Struct({
  value: Schema.Union([Schema.String, Schema.Finite]),
  row: Schema.Int,
});
export type PagePosition = typeof PagePosition.Type;

export const FilterCursor = Schema.Struct({ group: EntryGroup, after: Schema.NullOr(PagePosition) });
export type FilterCursor = typeof FilterCursor.Type;

export const FilterQuery = Schema.Struct({
  where: Condition,
  includeHidden: Schema.Boolean,
  sort: Schema.NullOr(FilterSort),
  cursor: Schema.NullOr(FilterCursor),
  limit: Schema.Int,
});
export type FilterQuery = typeof FilterQuery.Type;

export const FilteredPage = Schema.Struct({
  matches: Schema.Array(EntryMatch),
  media: Schema.Array(Media),
  next: Schema.NullOr(FilterCursor),
});
export type FilteredPage = typeof FilteredPage.Type;

export const FilterScope = Schema.Struct({
  where: Schema.NullOr(Condition),
  includeHidden: Schema.Boolean,
});
export type FilterScope = typeof FilterScope.Type;

export const ValueQuery = Schema.Struct({
  ...FilterScope.fields,
  key: PropertyKey,
  text: Schema.String,
});
export type ValueQuery = typeof ValueQuery.Type;
