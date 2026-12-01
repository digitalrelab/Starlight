import { DEFAULT_PROJECT_ICON, type ProjectCandidate, type ProjectDraft } from "@starlight/client";
import { createStore } from "@starlight/store";
import { useStarlight } from "#renderer/lib/context.ts";
import { useFolderAction } from "./use-folder-action.ts";

export interface NewProject {
  readonly candidate: ProjectCandidate;
  readonly draft: ProjectDraft;
  readonly onOpen: (projectId: string) => void;
}

export const newProject = createStore<NewProject | null>(null);

export const useChooseFolder = (onOpen: NewProject["onOpen"], onChosen?: () => void) => {
  const { mutations } = useStarlight();
  return useFolderAction("Couldn’t use the folder", mutations.inspectFolder(), (candidate) => {
    const { name } = candidate.folder;
    newProject.set({
      candidate,
      draft: { id: crypto.randomUUID(), name, icon: DEFAULT_PROJECT_ICON },
      onOpen,
    });
    onChosen?.();
  });
};
