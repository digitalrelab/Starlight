import { Schema } from "effect";
import { ChatId, ChatNotFound } from "./chat.ts";
import { EntryKind } from "./entry.ts";
import { EntryError } from "./errors.ts";
import { EntryRef } from "./ids.ts";

export const Favorite = Schema.Union([
  Schema.TaggedStruct("Entry", {
    ref: EntryRef,
    directory: EntryRef,
    name: Schema.String,
    kind: EntryKind,
    missing: Schema.Boolean,
  }),
  Schema.TaggedStruct("Chat", { id: ChatId }),
]);
export type Favorite = typeof Favorite.Type;

export const FavoriteError = Schema.Union([...EntryError.members, ChatNotFound]);
export type FavoriteError = typeof FavoriteError.Type;
