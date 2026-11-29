import {
  type Entry,
  type EntryLocation,
  type EntryRef,
  entryKey,
  type LocatedEntry,
} from "@starlight/client";
import { linkOptions } from "@tanstack/react-router";
import { type DirectorySearch, toDirectorySearch, toFileSearch } from "./directory-search.ts";

const browseLink = (projectId: string, search: DirectorySearch) =>
  linkOptions({ to: "/p/$projectId", params: { projectId }, search });

export const directoryLink = (projectId: string, directory: EntryRef | null) =>
  browseLink(projectId, toDirectorySearch(directory));

export const revealLink = (file: EntryRef, { project, directory }: EntryLocation) => ({
  ...directoryLink(project, directory),
  state: { revealed: file },
});

export const composeLink = (projectId: string, directory: EntryRef, file: EntryRef) => ({
  ...browseLink(projectId, toFileSearch(directory, file)),
  state: { closesToPrevious: true, composing: entryKey(file) },
});

export const locationLink = (
  { ref, kind }: Pick<Entry, "ref" | "kind">,
  { project, directory }: EntryLocation,
) => browseLink(project, kind === "directory" ? toDirectorySearch(ref) : toFileSearch(directory, ref));

export const entryLink = ({ entry, location, browsable }: LocatedEntry) =>
  location && browsable ? locationLink(entry, location) : undefined;
