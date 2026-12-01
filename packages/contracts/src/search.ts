import { Schema } from "effect";
import { ChatId } from "./chat.ts";
import { Condition } from "./condition.ts";
import { EntryLocation, LocatedEntry } from "./location.ts";
import { ProjectFolder } from "./project.ts";

export const SearchQuery = Schema.Struct({
  text: Schema.String,
  where: Schema.NullOr(Condition),
  includeHidden: Schema.Boolean,
  limit: Schema.Int,
});
export type SearchQuery = typeof SearchQuery.Type;

export const EntryMatch = Schema.Struct({
  ...LocatedEntry.fields,
  location: EntryLocation,
  folders: Schema.Array(Schema.String),
});
export type EntryMatch = typeof EntryMatch.Type;

const relativePath = Schema.NullOr(Schema.String);

export const ReferenceMatch = Schema.Union([
  Schema.TaggedStruct("Entry", { ...EntryMatch.fields, relativePath }),
  Schema.TaggedStruct("ProjectFolder", { folder: ProjectFolder, projectName: Schema.String, relativePath }),
  Schema.TaggedStruct("Chat", { id: ChatId, title: Schema.String }),
]);
export type ReferenceMatch = typeof ReferenceMatch.Type;
