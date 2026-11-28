import type { Entry, EntryLocation, LocatedEntry } from "@starlight/client";
import { linkOptions } from "@tanstack/react-router";
import { toDirectorySearch, toFileSearch } from "#renderer/features/browser/directory-search.ts";

export const locationLink = (
  { ref, kind }: Pick<Entry, "ref" | "kind">,
  { project, directory }: EntryLocation,
) =>
  linkOptions({
    to: "/p/$projectId",
    params: { projectId: project },
    search: kind === "directory" ? toDirectorySearch(ref) : toFileSearch(directory, ref),
  });

export const entryLink = ({ entry, location }: LocatedEntry) =>
  location ? locationLink(entry, location) : undefined;
