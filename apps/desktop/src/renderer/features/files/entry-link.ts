import type { EntryLocation, EntryRef } from "@starlight/client";
import { linkOptions } from "@tanstack/react-router";
import { toDirectorySearch, toFileSearch } from "#renderer/features/browser/directory-search.ts";

export const projectEntryLink = (
  projectId: string,
  ref: EntryRef,
  { kind, directory }: Pick<EntryLocation, "kind" | "directory">,
) =>
  linkOptions({
    to: "/p/$projectId",
    params: { projectId },
    search: kind === "directory" ? toDirectorySearch(ref) : toFileSearch(directory, ref),
  });

export const entryLink = (ref: EntryRef, location: EntryLocation) =>
  location.project === null ? undefined : projectEntryLink(location.project, ref, location);
