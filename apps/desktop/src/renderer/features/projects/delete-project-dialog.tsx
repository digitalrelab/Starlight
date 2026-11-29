import { Delete02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { Project } from "@starlight/client";
import { ConfirmDialog } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useStarlight } from "#renderer/lib/context.ts";
import { forgetProject } from "./project-memory.ts";

interface Props {
  readonly project: Project;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

export const DeleteProjectDialog = ({ project, open, onOpenChange }: Props) => {
  const { mutations } = useStarlight();
  const remove = useMutation({
    ...mutations.deleteProject(),
    meta: { failure: "Couldn’t delete the project" },
  });
  const navigate = useNavigate();

  const onConfirm = async () => {
    forgetProject(project.id);
    await navigate({ to: "/settings" });
    remove.mutate(project.id);
  };

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      action="Delete project"
      subject={project.name}
      message="Your files aren’t deleted. Its chats move to Agent."
      icon={Delete02Icon}
      onConfirm={() => void onConfirm()}
    />
  );
};
