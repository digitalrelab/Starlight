import { DirectoryMissing, OutsideProject } from "@starlight/client";
import { toastFailure } from "@starlight/ui";
import { useNavigate } from "@tanstack/react-router";
import { projectSettingsLink } from "#renderer/features/navigation/project-settings-link.ts";

export const useToastUnsavedNote = (projectId: string) => {
  const navigate = useNavigate();
  const chooseFolder = {
    label: "Choose folder",
    run: () => navigate(projectSettingsLink(projectId)),
  };
  return (error: Error) => {
    const unreachable = error instanceof DirectoryMissing || error instanceof OutsideProject;
    toastFailure("Couldn’t save the note", error.message, unreachable ? chooseFolder : undefined);
  };
};
