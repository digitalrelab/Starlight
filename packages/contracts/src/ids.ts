import { Schema } from "effect";
import { prefixedId } from "./prefixed-id.ts";

export const ProjectId = Schema.String.pipe(Schema.brand("ProjectId"));
export type ProjectId = typeof ProjectId.Type;

export const SourceId = Schema.String.pipe(Schema.brand("SourceId"));
export type SourceId = typeof SourceId.Type;

export const EntryId = Schema.String.pipe(Schema.brand("EntryId"));
export type EntryId = typeof EntryId.Type;

export const SourceKey = Schema.String.pipe(Schema.brand("SourceKey"));
export type SourceKey = typeof SourceKey.Type;

export const FileId = prefixedId("fil", Schema.brand("FileId"));
export type FileId = typeof FileId.Type;

export const SubagentId = Schema.String.pipe(Schema.brand("SubagentId"));
export type SubagentId = typeof SubagentId.Type;

export const EntryRef = Schema.Struct({ source: SourceId, id: EntryId });
export type EntryRef = typeof EntryRef.Type;

const WINDOWS_PATH = /^(?:[a-z]:[\\/]|\\\\)/i;

export const splitPath = (path: string) => {
  const backslash = WINDOWS_PATH.test(path) ? path.lastIndexOf("\\") : -1;
  const nameStart = Math.max(path.lastIndexOf("/"), backslash) + 1;
  return { folder: path.slice(0, nameStart), name: path.slice(nameStart) };
};

export const entryName = ({ id }: EntryRef) => splitPath(id).name || id;

export const entryKey = ({ source, id }: EntryRef) => JSON.stringify([source, id]);

export const entryRefOf = (key: string): EntryRef | null => {
  try {
    const [source, id, ...rest]: ReadonlyArray<unknown> = JSON.parse(key);
    return typeof source === "string" && typeof id === "string" && rest.length === 0
      ? EntryRef.make({ source: SourceId.make(source), id: EntryId.make(id) })
      : null;
  } catch {
    return null;
  }
};

export const LocalSource = SourceId.make("local");

export const localRef = (path: string): EntryRef => ({ source: LocalSource, id: EntryId.make(path) });
