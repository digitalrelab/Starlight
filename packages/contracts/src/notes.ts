import { Schema } from "effect";
import { EntryRef } from "./ids.ts";

export const DEFAULT_NOTES_FOLDER = "Notes";

export const NotesFolder = Schema.Struct({
  ref: EntryRef,
  folders: Schema.Array(Schema.String),
  missing: Schema.Boolean,
});
export type NotesFolder = typeof NotesFolder.Type;
