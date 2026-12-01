import { type EntryRef, entryKey, entryRef } from "@starlight/client";

export interface DirectorySearch {
  readonly source?: string;
  readonly entry?: string;
}

export const parseDirectorySearch = (search: {
  readonly [Key in keyof DirectorySearch]?: unknown;
}): DirectorySearch => {
  const { source, entry } = search;
  if (typeof source !== "string") return {};
  return {
    source,
    ...(typeof entry === "string" && { entry }),
  };
};

export const directoryKey = (directory: EntryRef | null) => (directory ? entryKey(directory) : "");

export const toDirectory = ({ source, entry }: DirectorySearch): EntryRef | null =>
  source !== undefined && entry !== undefined ? entryRef(source, entry) : null;

export const toDirectorySearch = (directory: EntryRef | null): DirectorySearch =>
  directory ? { source: directory.source, entry: directory.id } : {};
