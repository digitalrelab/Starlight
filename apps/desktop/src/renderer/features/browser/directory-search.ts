import { type EntryRef, entryKey, entryRef } from "@starlight/client";
import { linkOptions } from "@tanstack/react-router";

export interface DirectorySearch {
  readonly source?: string;
  readonly entry?: string;
  readonly file?: string;
}

export const parseDirectorySearch = (search: {
  readonly [Key in keyof DirectorySearch]?: unknown;
}): DirectorySearch => {
  const { source, entry, file } = search;
  if (typeof source !== "string" || typeof entry !== "string") return {};
  return typeof file === "string" ? { source, entry, file } : { source, entry };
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

export const directoryLink = (projectId: string, directory: EntryRef | null) =>
  linkOptions({ to: "/p/$projectId", params: { projectId }, search: toDirectorySearch(directory) });

export const composeLink = (projectId: string, directory: EntryRef, file: EntryRef) =>
  linkOptions({
    to: "/p/$projectId",
    params: { projectId },
    search: toFileSearch(directory, file),
    state: { fromDirectory: true, composing: entryKey(file) },
  });
