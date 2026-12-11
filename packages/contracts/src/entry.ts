import { Schema } from "effect";
import { SourceError } from "./errors.ts";
import { EntryRef, FileId, SourceKey } from "./ids.ts";

export const EntryKind = Schema.Literals(["file", "directory", "symlink", "other"]);
export type EntryKind = typeof EntryKind.Type;

export const CreatableKind = Schema.Literals(["file", "directory"]);
export type CreatableKind = typeof CreatableKind.Type;

export const Entry = Schema.Struct({
  ref: EntryRef,
  sourceKey: SourceKey,
  fileId: Schema.NullOr(FileId),
  name: Schema.String,
  kind: EntryKind,
  size: Schema.Number,
  createdAt: Schema.Number,
  modifiedAt: Schema.Number,
  hidden: Schema.Boolean,
});
export type Entry = typeof Entry.Type;

export const Crumb = Schema.Struct({ ref: EntryRef, name: Schema.String });
export type Crumb = typeof Crumb.Type;

export const isValidEntryName = (name: string) =>
  name.trim() !== "" && name !== "." && name !== ".." && !/[/\\\0]/.test(name);

export const Listing = Schema.Struct({ trail: Schema.Array(Crumb), entries: Schema.Array(Entry) });
export type Listing = typeof Listing.Type;

export const EntryIdentity = Schema.Struct({ name: Schema.NonEmptyString, sourceKey: SourceKey });
export type EntryIdentity = typeof EntryIdentity.Type;

export const MoveOutcome = Schema.Struct({
  moved: Schema.Array(EntryIdentity),
  failed: Schema.Array(SourceError),
});
export type MoveOutcome = typeof MoveOutcome.Type;

export const PasteOutcome = Schema.Struct({
  pasted: Schema.Array(EntryRef),
  failed: Schema.Array(SourceError),
});
export type PasteOutcome = typeof PasteOutcome.Type;

export const TrashOutcome = Schema.Struct({
  trashedFiles: Schema.Array(FileId),
  failed: Schema.Array(SourceError),
});
export type TrashOutcome = typeof TrashOutcome.Type;

export const ImportEvent = Schema.Union([
  Schema.TaggedStruct("Copying", { copied: Schema.Finite }),
  Schema.TaggedStruct("Imported", { path: Schema.String }),
]);
export type ImportEvent = typeof ImportEvent.Type;

export const EntryChange = Schema.Union([
  Schema.TaggedStruct("Changed", { directories: Schema.Array(EntryRef) }),
  Schema.TaggedStruct("Resync", {}),
  Schema.TaggedStruct("Indexed", {}),
  Schema.TaggedStruct("Cataloged", {}),
]);
export type EntryChange = typeof EntryChange.Type;
