import type { Project } from "@starlight/client";
import { Avatar, type AvatarProps } from "@starlight/ui";

interface Props {
  readonly project: Pick<Project, "id" | "name" | "icon">;
  readonly size?: AvatarProps["size"];
}

export const ProjectAvatar = ({ project, size }: Props) => (
  <Avatar
    seed={project.id}
    label={project.name}
    symbol={project.icon.symbol}
    color={project.icon.color}
    size={size}
  />
);
