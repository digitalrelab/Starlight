import { Schema } from "effect";
import { EntryRef } from "./ids.ts";

export const FolderPlace = Schema.Literals(["desktop", "documents", "downloads", "code"]);
export type FolderPlace = typeof FolderPlace.Type;

export const SuggestedFolder = Schema.Struct({
  ref: EntryRef,
  name: Schema.String,
  place: FolderPlace,
});
export type SuggestedFolder = typeof SuggestedFolder.Type;
