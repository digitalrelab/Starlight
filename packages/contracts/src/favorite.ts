import { Schema } from "effect";
import { ChatId, ChatNotFound } from "./chat.ts";
import { EntryKind } from "./entry.ts";
import { EntryError } from "./errors.ts";
import { EntryRef } from "./ids.ts";
import { EntryLocation } from "./location.ts";

export const Favorite = Schema.Union([
  Schema.TaggedStruct("Entry", {
    ref: EntryRef,
    name: Schema.String,
    kind: EntryKind,
    location: EntryLocation,
    relativePath: Schema.NullOr(Schema.String),
    missing: Schema.Boolean,
  }),
  Schema.TaggedStruct("Chat", { id: ChatId }),
]);
export type Favorite = typeof Favorite.Type;

export const FavoriteError = Schema.Union([...EntryError.members, ChatNotFound]);
export type FavoriteError = typeof FavoriteError.Type;
