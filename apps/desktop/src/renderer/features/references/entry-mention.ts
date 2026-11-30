import {
  type Crumb,
  type Entry,
  entryReference,
  type Project,
  referenceUrl,
  relativeUrlOf,
} from "@starlight/client";
import { markdownLink } from "@starlight/markdown";
import { mountAt } from "#renderer/features/navigation/folder-names.ts";

const urlOf = (project: Project, [root, ...folders]: ReadonlyArray<Crumb>, { ref, name }: Entry) => {
  const mount = root && mountAt(project, root.ref);
  return mount
    ? relativeUrlOf([mount.name, ...folders.map((folder) => folder.name), name].join("/"))
    : referenceUrl(entryReference(ref));
};

export const entryMention = (project: Project, trail: ReadonlyArray<Crumb>, entry: Entry) =>
  markdownLink(entry.name, urlOf(project, trail, entry));
