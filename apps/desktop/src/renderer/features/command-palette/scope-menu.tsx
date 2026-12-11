import type { Project } from "@starlight/client";
import { ChevronDownIcon, GlobeIcon, Icon } from "@starlight/icons";
import { Button, Kbd, Menu } from "@starlight/ui";
import type { RefObject } from "react";
import {
  ALL_SCOPE,
  commandPalette,
  CURRENT_SCOPE,
  toggleScope,
} from "#renderer/features/navigation/command-palette.ts";
import { ProjectAvatar } from "#renderer/features/projects/project-avatar.tsx";

const ALL = "all";

const ALL_LABEL = "All projects";

const TOGGLE_SHORTCUT = ["Tab"];

export const scopeShortcut = (current: Project | null) => ({
  shortcut: TOGGLE_SHORTCUT,
  run: current ? toggleScope : undefined,
});

interface Props {
  readonly projects: ReadonlyArray<Project>;
  readonly current: Project | null;
  readonly scoped: Project | null;
  readonly inputRef: RefObject<HTMLInputElement | null>;
}

export const ScopeMenu = ({ projects, current, scoped, inputRef }: Props) => {
  const others = projects.filter(({ id }) => id !== current?.id);
  const choose = (value: string) =>
    commandPalette.scope.set(
      value === ALL ? ALL_SCOPE : value === current?.id ? CURRENT_SCOPE : { _tag: "Project", id: value },
    );
  return (
    <>
      <Menu.Root>
        <Menu.Trigger render={<Button className="min-w-0 text-subtle" />}>
          {scoped ? <ProjectAvatar project={scoped} /> : <Icon icon={GlobeIcon} />}
          <span className="truncate text-default">{scoped?.name ?? ALL_LABEL}</span>
          <Icon icon={ChevronDownIcon} size={14} className="text-subtlest" />
        </Menu.Trigger>
        <Menu.Popup
          finalFocus={() => inputRef.current}
          className="max-h-[min(28rem,var(--available-height))]"
        >
          <Menu.RadioGroup value={scoped?.id ?? ALL} onValueChange={choose}>
            {current ? (
              <Menu.RadioItem value={current.id} icon={<ProjectAvatar project={current} />} closeOnClick>
                {current.name}
              </Menu.RadioItem>
            ) : null}
            <Menu.RadioItem value={ALL} icon={GlobeIcon} closeOnClick>
              {ALL_LABEL}
            </Menu.RadioItem>
            {others.length > 0 ? (
              <>
                <Menu.Separator />
                <Menu.Scroll>
                  <Menu.Group>
                    <Menu.GroupLabel>{current ? "Other projects" : "Projects"}</Menu.GroupLabel>
                    {others.map((project) => (
                      <Menu.RadioItem
                        key={project.id}
                        value={project.id}
                        icon={<ProjectAvatar project={project} />}
                        closeOnClick
                      >
                        {project.name}
                      </Menu.RadioItem>
                    ))}
                  </Menu.Group>
                </Menu.Scroll>
              </>
            ) : null}
          </Menu.RadioGroup>
        </Menu.Popup>
      </Menu.Root>
      {current ? (
        <span className="flex shrink-0 items-center gap-1.5 px-2.5 text-subtlest">
          <Kbd shortcut={TOGGLE_SHORTCUT} />
          {scoped?.id === current.id ? ALL_LABEL : current.name}
        </span>
      ) : null}
    </>
  );
};
