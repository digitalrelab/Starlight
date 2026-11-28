import { COLOR_FAMILIES, HEX_COLOR } from "@starlight/color";
import { Schema } from "effect";
import { ChatId } from "./chat.ts";
import { EntryRef } from "./ids.ts";
import { EntryLocation } from "./reference.ts";

export const EntryMatch = Schema.Struct({
  ref: EntryRef,
  location: EntryLocation,
  folders: Schema.Array(Schema.String),
});
export type EntryMatch = typeof EntryMatch.Type;

export const ReferenceMatch = Schema.Union([
  Schema.TaggedStruct("Entry", { ...EntryMatch.fields, relativePath: Schema.NullOr(Schema.String) }),
  Schema.TaggedStruct("Chat", { id: ChatId, title: Schema.String }),
]);
export type ReferenceMatch = typeof ReferenceMatch.Type;
export type EntryReferenceMatch = Extract<ReferenceMatch, { readonly _tag: "Entry" }>;

export const ColorQuery = Schema.Union([
  Schema.TaggedStruct("Similar", { color: Schema.String.check(Schema.isPattern(HEX_COLOR)) }),
  Schema.TaggedStruct("Family", { family: Schema.Literals(COLOR_FAMILIES) }),
]);
export type ColorQuery = typeof ColorQuery.Type;
