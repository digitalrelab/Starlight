import { Schema } from "effect";
import { Entry } from "./entry.ts";
import { EntryRef, ProjectId } from "./ids.ts";
import { FileToken } from "./media.ts";

export const EntryLocation = Schema.Struct({
  project: ProjectId,
  directory: EntryRef,
});
export type EntryLocation = typeof EntryLocation.Type;

export const LocatedEntry = Schema.Struct({
  entry: Entry,
  location: Schema.NullOr(EntryLocation),
  token: Schema.NullOr(FileToken),
});
export type LocatedEntry = typeof LocatedEntry.Type;
