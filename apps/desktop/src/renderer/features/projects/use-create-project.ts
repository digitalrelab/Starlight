import { useNavigate } from "@tanstack/react-router";
import { setUpProject, useChooseFolder } from "./project-setup.ts";

export const useCreateProject = (onOpen?: (projectId: string) => void) => {
  const navigate = useNavigate();
  const open =
    onOpen ?? ((projectId: string) => void navigate({ to: "/p/$projectId", params: { projectId } }));
  return useChooseFolder((candidate) => setUpProject(candidate, open));
};
