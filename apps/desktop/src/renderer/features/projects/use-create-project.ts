import { useNavigate } from "@tanstack/react-router";
import { setUpProject, useChooseFolder } from "./project-setup.ts";

export const useEnterProject = () => {
  const navigate = useNavigate();
  return (projectId: string) => void navigate({ to: "/p/$projectId", params: { projectId } });
};

export const useCreateProject = (onOpen?: (projectId: string) => void) => {
  const enter = useEnterProject();
  return useChooseFolder((candidate) => setUpProject(candidate, onOpen ?? enter));
};
