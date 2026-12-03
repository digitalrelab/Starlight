import { type Crumb, type EntryRef, entryKey, type Project } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

const isProjectFolder = ({ folder }: Project, ref: EntryRef) => entryKey(folder.ref) === entryKey(ref);

export const folderNameOf = (project: Project, { ref, name }: Crumb) =>
  isProjectFolder(project, ref) ? project.name : name;

const pathIn = (project: Project, [root, ...folders]: ReadonlyArray<Crumb>, { name }: Crumb) =>
  root && isProjectFolder(project, root.ref)
    ? [project.folder.name, ...folders.map((folder) => folder.name), name].join("/")
    : null;

export const usePathIn = (projectId: string) => {
  const { queries } = useStarlight();
  const { data: project } = useQuery(queries.project(projectId));
  return project && ((trail: ReadonlyArray<Crumb>, crumb: Crumb) => pathIn(project, trail, crumb));
};
