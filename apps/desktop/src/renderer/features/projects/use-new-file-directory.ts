import type { Project } from "@starlight/client";
import { useLastDirectory } from "./project-memory.ts";

export const useNewFileDirectory = (project: Project | null | undefined) => {
  const last = useLastDirectory(project?.id ?? null);
  return last ?? project?.mounts[0]?.root ?? null;
};
