import { type Crumb, type EntryRef, entryKey, type Project } from "@starlight/client";

const isProjectFolder = ({ folder }: Project, ref: EntryRef) => entryKey(folder.ref) === entryKey(ref);

export const folderNameOf = (project: Project, { ref, name }: Crumb) =>
  isProjectFolder(project, ref) ? project.name : name;

export const pathIn = (project: Project, [root, ...folders]: ReadonlyArray<Crumb>, { name }: Crumb) =>
  root && isProjectFolder(project, root.ref)
    ? [project.folder.name, ...folders.map((folder) => folder.name), name].join("/")
    : null;
