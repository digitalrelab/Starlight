import { type Crumb, type EntryRef, entryKey, mountNameOf, type Project } from "@starlight/client";

export const mountAt = (project: Project, ref: EntryRef) =>
  project.mounts.find(({ root }) => entryKey(root) === entryKey(ref));

export const folderNameOf = (project: Project, { ref, name }: Crumb) => {
  const mount = mountAt(project, ref);
  return mount ? mountNameOf(project, mount) : name;
};
