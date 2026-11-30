import { type Crumb, entryReference, type Project, referenceUrl, relativeUrlOf } from "@starlight/client";
import { markdownLink } from "@starlight/markdown";
import { mountAt } from "#renderer/features/navigation/folder-names.ts";

const pathIn = (project: Project, [root, ...folders]: ReadonlyArray<Crumb>, { ref, name }: Crumb) => {
  const self = mountAt(project, ref);
  if (self) return self.name;
  const mount = root && mountAt(project, root.ref);
  return mount && [mount.name, ...folders.map((folder) => folder.name), name].join("/");
};

export const entryMention = (project: Project, trail: ReadonlyArray<Crumb>, entry: Crumb) => {
  const path = pathIn(project, trail, entry);
  const url = path === undefined ? referenceUrl(entryReference(entry.ref)) : relativeUrlOf(path);
  return markdownLink(entry.name, url);
};
