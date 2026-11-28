import { type Crumb, entryKey, mountNameOf, type Project } from "@starlight/client";

export const folderNameOf = (project: Project, { ref, name }: Crumb) => {
  const mount = project.mounts.find(({ root }) => entryKey(root) === entryKey(ref));
  return mount ? mountNameOf(project, mount) : name;
};
