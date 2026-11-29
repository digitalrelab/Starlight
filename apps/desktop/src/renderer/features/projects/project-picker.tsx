import { ArrowDown01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { Project } from "@starlight/client";
import { Icon, Menu, pickerTrigger } from "@starlight/ui";
import { ProjectAvatar } from "./project-avatar.tsx";

interface Props {
  readonly projects: ReadonlyArray<Project>;
  readonly value: Project;
  readonly onChange: (projectId: string) => void;
  readonly disabled: boolean;
}

export const ProjectPicker = ({ projects, value, onChange, disabled }: Props) => (
  <Menu.Root>
    <Menu.Trigger type="button" disabled={disabled} className={pickerTrigger}>
      <ProjectAvatar project={value} />
      <span className="truncate">{value.name}</span>
      <Icon icon={ArrowDown01Icon} size={14} className="text-subtlest" />
    </Menu.Trigger>
    <Menu.Popup>
      <Menu.RadioGroup value={value.id} onValueChange={onChange}>
        {projects.map((project) => (
          <Menu.RadioItem key={project.id} value={project.id} icon={<ProjectAvatar project={project} />}>
            {project.name}
          </Menu.RadioItem>
        ))}
      </Menu.RadioGroup>
    </Menu.Popup>
  </Menu.Root>
);
