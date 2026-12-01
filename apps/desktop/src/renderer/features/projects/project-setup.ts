import { DEFAULT_PROJECT_ICON, type ProjectCandidate, type ProjectDraft } from "@starlight/client";
import { createStore } from "@starlight/store";
import { useStarlight } from "#renderer/lib/context.ts";
import { useFolderAction } from "./use-folder-action.ts";

export interface ProjectSetup {
  readonly candidate: ProjectCandidate;
  readonly draft: ProjectDraft;
  readonly onOpen: (projectId: string) => void;
}

export const projectSetup = createStore<ProjectSetup | null>(null);

export const editProjectDraft = (changes: Partial<Pick<ProjectDraft, "name" | "icon">>) => {
  const setup = projectSetup.get();
  if (setup) projectSetup.set({ ...setup, draft: { ...setup.draft, ...changes } });
};

export const setUpProject = (candidate: ProjectCandidate, onOpen: ProjectSetup["onOpen"]) => {
  const { name, ref: folder } = candidate.folder;
  const draft = { id: crypto.randomUUID(), name, icon: DEFAULT_PROJECT_ICON, folder };
  projectSetup.set({ candidate, draft, onOpen });
};

export const useChooseFolder = (onChosen: (candidate: ProjectCandidate) => void) => {
  const { mutations } = useStarlight();
  return useFolderAction("Couldn’t use the folder", mutations.inspectFolder(), onChosen);
};
