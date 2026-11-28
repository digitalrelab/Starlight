import type { LocatedEntry } from "@starlight/client";
import type { LinkOptions } from "@tanstack/react-router";
import { toDirectorySearch, toFileSearch } from "#renderer/features/browser/directory-search.ts";

export const entryLink = ({
  entry: { ref, kind },
  location,
}: Pick<LocatedEntry, "entry" | "location">): LinkOptions | undefined =>
  location
    ? {
        to: "/p/$projectId",
        params: { projectId: location.project },
        search: kind === "directory" ? toDirectorySearch(ref) : toFileSearch(location.directory, ref),
      }
    : undefined;
