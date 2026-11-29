import { type EntryRef, entryKey, entryRef } from "@starlight/client";

export interface DirectorySearch {
  readonly source?: string;
  readonly entry?: string;
  readonly file?: string;
}

export const parseDirectorySearch = (search: {
  readonly [Key in keyof DirectorySearch]?: unknown;
}): DirectorySearch => {
  const { source, entry, file } = search;
  if (typeof source !== "string") return {};
  return {
    source,
    ...(typeof entry === "string" && { entry }),
    ...(typeof file === "string" && { file }),
  };
};

export const directoryKey = (directory: EntryRef | null) => (directory ? entryKey(directory) : "");

export const toDirectory = ({ source, entry }: DirectorySearch): EntryRef | null =>
  source !== undefined && entry !== undefined ? entryRef(source, entry) : null;

export const toFile = ({ source, file }: DirectorySearch): EntryRef | null =>
  source !== undefined && file !== undefined ? entryRef(source, file) : null;

export const toDirectorySearch = (directory: EntryRef | null): DirectorySearch =>
  directory ? { source: directory.source, entry: directory.id } : {};

export const toFileSearch = (directory: EntryRef, file: EntryRef): DirectorySearch => ({
  ...toDirectorySearch(directory),
  file: file.id,
});
