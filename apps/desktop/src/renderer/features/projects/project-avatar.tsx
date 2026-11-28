import type { Project } from "@starlight/client";
import { Avatar } from "@starlight/ui";

export const ProjectAvatar = ({ project }: { readonly project: Pick<Project, "id" | "name"> }) => (
  <Avatar seed={project.id} label={project.name} />
);
