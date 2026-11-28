import { COLOR_FAMILIES, HEX_COLOR } from "@starlight/color";
import { Schema } from "effect";
import { ChatId } from "./chat.ts";
import { EntryLocation, LocatedEntry } from "./location.ts";
import { Mount } from "./project.ts";

export const EntryMatch = Schema.Struct({
  ...LocatedEntry.fields,
  location: EntryLocation,
  folders: Schema.Array(Schema.String),
});
export type EntryMatch = typeof EntryMatch.Type;

const relativePath = Schema.NullOr(Schema.String);

export const ReferenceMatch = Schema.Union([
  Schema.TaggedStruct("Entry", { ...EntryMatch.fields, relativePath }),
  Schema.TaggedStruct("Mount", { mount: Mount, projectName: Schema.String, relativePath }),
  Schema.TaggedStruct("Chat", { id: ChatId, title: Schema.String }),
]);
export type ReferenceMatch = typeof ReferenceMatch.Type;

export const ColorQuery = Schema.Union([
  Schema.TaggedStruct("Similar", { color: Schema.String.check(Schema.isPattern(HEX_COLOR)) }),
  Schema.TaggedStruct("Family", { family: Schema.Literals(COLOR_FAMILIES) }),
]);
export type ColorQuery = typeof ColorQuery.Type;
