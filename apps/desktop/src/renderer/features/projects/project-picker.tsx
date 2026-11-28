import { ArrowDown01Icon, FolderOffIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { Project } from "@starlight/client";
import { Icon, Menu } from "@starlight/ui";
import { ProjectAvatar } from "./project-avatar.tsx";
import { NO_PROJECT } from "./project-name.ts";

const NONE = "none";

interface Props {
  readonly projects: ReadonlyArray<Project>;
  readonly value: Project | null;
  readonly onChange: (projectId: string | null) => void;
}

export const ProjectPicker = ({ projects, value, onChange }: Props) => (
  <Menu.Root>
    <Menu.Trigger
      type="button"
      className="inline-flex h-control min-w-0 items-center gap-1.5 rounded-full px-2.5 text-sm text-subtle focus-ring highlighted:bg-neutral-subtle-hovered highlighted:text-default"
    >
      {value ? <ProjectAvatar project={value} /> : <Icon icon={FolderOffIcon} size={14} />}
      <span className="truncate">{value?.name ?? NO_PROJECT}</span>
      <Icon icon={ArrowDown01Icon} size={14} className="text-subtlest" />
    </Menu.Trigger>
    <Menu.Popup>
      <Menu.RadioGroup value={value?.id ?? NONE} onValueChange={(id) => onChange(id === NONE ? null : id)}>
        {projects.map((project) => (
          <Menu.RadioItem key={project.id} value={project.id} icon={<ProjectAvatar project={project} />}>
            {project.name}
          </Menu.RadioItem>
        ))}
        {projects.length > 0 ? <Menu.Separator /> : null}
        <Menu.RadioItem value={NONE} icon={FolderOffIcon}>
          {NO_PROJECT}
        </Menu.RadioItem>
      </Menu.RadioGroup>
    </Menu.Popup>
  </Menu.Root>
);
