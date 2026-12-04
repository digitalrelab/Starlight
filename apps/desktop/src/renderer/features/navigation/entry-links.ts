import type { Entry, EntryLocation, EntryRef, LocatedEntry } from "@starlight/client";
import { linkOptions } from "@tanstack/react-router";
import { toDirectorySearch } from "./directory-search.ts";
import { openedLink } from "./opened-item.ts";

export const directoryLink = (projectId: string, directory: EntryRef | null) =>
  linkOptions({ to: "/p/$projectId", params: { projectId }, search: toDirectorySearch(directory) });

interface Place {
  readonly project: string;
  readonly directory: EntryRef;
}

export const revealLink = (file: EntryRef, { project, directory }: Place) => ({
  ...directoryLink(project, directory),
  state: { revealed: file },
});

export const locationLink = ({ ref, kind }: Pick<Entry, "ref" | "kind">, location: EntryLocation) => {
  switch (kind) {
    case "file":
      return openedLink({ _tag: "File", ref });
    case "directory":
      return directoryLink(location.project, ref);
    default:
      return revealLink(ref, location);
  }
};

export const entryLink = ({ entry, location, browsable }: LocatedEntry) =>
  location && (browsable || entry.kind === "file") ? locationLink(entry, location) : undefined;
