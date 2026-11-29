import { Schema } from "effect";
import { Crumb, Entry } from "./entry.ts";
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
  browsable: Schema.Boolean,
  token: Schema.NullOr(FileToken),
  trail: Schema.Array(Crumb),
});
export type LocatedEntry = typeof LocatedEntry.Type;
