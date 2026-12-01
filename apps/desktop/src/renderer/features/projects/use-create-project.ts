import { useNavigate } from "@tanstack/react-router";
import { useChooseFolder } from "./project-setup.ts";

export const useCreateProject = (onOpen?: (projectId: string) => void) => {
  const navigate = useNavigate();
  return useChooseFolder(
    onOpen ?? ((projectId) => void navigate({ to: "/p/$projectId", params: { projectId } })),
  );
};
