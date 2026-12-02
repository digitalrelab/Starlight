import { Schema } from "effect";
import { ChatId } from "./chat.ts";
import { EntryRef, ProjectId } from "./ids.ts";

export const DEFAULT_NOTES_FOLDER = "Notes";

export const NotesFolder = Schema.Struct({
  ref: EntryRef,
  folders: Schema.Array(Schema.String),
  missing: Schema.Boolean,
});
export type NotesFolder = typeof NotesFolder.Type;

export const NoteOrigin = Schema.Union([
  Schema.TaggedStruct("Chat", { id: ChatId }),
  Schema.TaggedStruct("File", { projectId: ProjectId, ref: EntryRef }),
]);
export type NoteOrigin = typeof NoteOrigin.Type;
