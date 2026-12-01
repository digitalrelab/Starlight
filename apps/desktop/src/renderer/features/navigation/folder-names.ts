import { type Crumb, type EntryRef, entryKey, mountNameOf, type Project } from "@starlight/client";

const mountAt = (project: Project, ref: EntryRef) =>
  project.mounts.find(({ root }) => entryKey(root) === entryKey(ref));

export const folderNameOf = (project: Project, { ref, name }: Crumb) => {
  const mount = mountAt(project, ref);
  return mount ? mountNameOf(project, mount) : name;
};

export const pathIn = (project: Project, [root, ...folders]: ReadonlyArray<Crumb>, { name }: Crumb) => {
  const mount = root && mountAt(project, root.ref);
  return mount ? [mount.name, ...folders.map((folder) => folder.name), name].join("/") : null;
};
