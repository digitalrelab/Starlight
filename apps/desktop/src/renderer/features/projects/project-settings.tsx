import { FolderAddIcon, FolderRemoveIcon, MoreHorizontalIcon } from "@hugeicons-pro/core-stroke-rounded";
import { entryKey, type Mount, type Project } from "@starlight/client";
import {
  AvatarPicker,
  Button,
  ConfirmDialog,
  Icon,
  IconButton,
  Item,
  Menu,
  RenameDialog,
  Switch,
} from "@starlight/ui";
import { useStore } from "@starlight/store";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { KindIcon } from "#renderer/features/files/kind-icon.tsx";
import { Location } from "#renderer/features/files/location.tsx";
import { startInCopy } from "./start-in-copy.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { ProjectAvatar } from "./project-avatar.tsx";
import { forgetPlace } from "./project-memory.ts";
import { useFolderAction } from "./use-folder-action.ts";

const Name = ({ project }: { readonly project: Project }) => {
  const { mutations } = useStarlight();
  const rename = useMutation({
    ...mutations.renameProject(),
    meta: { failure: "Couldn’t rename the project" },
  });
  const [renaming, setRenaming] = useState(false);
  return (
    <Item.Root>
      <Item.Title>Name</Item.Title>
      <Button aria-label={`Rename ${project.name}`} onClick={() => setRenaming(true)} className="min-w-0">
        <span className="truncate">{project.name}</span>
      </Button>
      <RenameDialog
        open={renaming}
        onOpenChange={setRenaming}
        noun="project"
        value={project.name}
        onRename={(name) => rename.mutate({ projectId: project.id, name })}
      />
    </Item.Root>
  );
};

const IconField = ({ project }: { readonly project: Project }) => {
  const { mutations } = useStarlight();
  const setIcon = useMutation({
    ...mutations.setProjectIcon(),
    meta: { failure: "Couldn’t change the icon" },
  });
  return (
    <Item.Root>
      <Item.Title>Icon</Item.Title>
      <AvatarPicker
        label="Change icon"
        value={project.icon}
        onChange={(icon) => setIcon.mutate({ projectId: project.id, icon })}
      >
        <ProjectAvatar project={project} size="lg" />
      </AvatarPicker>
    </Item.Root>
  );
};

interface FolderProps {
  readonly mount: Mount;
  readonly onRemove: () => void;
}

const Folder = ({ mount, onRemove }: FolderProps) => (
  <Item.Root>
    <Item.Main>
      <Item.Media>
        <KindIcon kind="folder" />
      </Item.Media>
      <Item.Content>
        <Item.Title>{mount.name}</Item.Title>
        <Location path={mount.root.id} />
      </Item.Content>
    </Item.Main>
    <Menu.Root>
      <Menu.Trigger render={<IconButton icon={MoreHorizontalIcon} label="Folder actions" />} />
      <Menu.Popup>
        <Menu.Item icon={FolderRemoveIcon} onClick={onRemove}>
          Remove from Project…
        </Menu.Item>
      </Menu.Popup>
    </Menu.Root>
  </Item.Root>
);

const Folders = ({ project }: { readonly project: Project }) => {
  const { mutations } = useStarlight();
  const add = useFolderAction("Couldn’t add the folder", mutations.addMount(project.id));
  const remove = useMutation({
    ...mutations.removeMount(project.id),
    meta: { failure: "Couldn’t remove the folder" },
  });
  const [removing, setRemoving] = useState<Mount | null>(null);
  return (
    <Item.Group title="Folders">
      <Item.List>
        {project.mounts.map((mount) => (
          <Folder key={entryKey(mount.root)} mount={mount} onRemove={() => setRemoving(mount)} />
        ))}
        <Item.Root className="min-h-12 py-2">
          <Button onClick={add.run} disabled={add.pending} className="-mx-2.5">
            <Icon icon={FolderAddIcon} className="text-subtle" />
            Add Folder…
          </Button>
        </Item.Root>
      </Item.List>
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={() => setRemoving(null)}
        action="Remove folder"
        subject={removing?.name ?? ""}
        message="Its files aren’t deleted."
        icon={FolderRemoveIcon}
        onConfirm={() => {
          if (!removing) return;
          forgetPlace(project.id);
          remove.mutate(removing.root);
        }}
      />
    </Item.Group>
  );
};

const StartInCopy = ({ project }: { readonly project: Project }) => {
  const { queries } = useStarlight();
  const { data: options } = useQuery(queries.worktreeOptions(project.id));
  const setting = startInCopy(project.id);
  const enabled = useStore(setting) === "yes";
  if (!options || options._tag === "Unavailable") return null;
  return (
    <Item.Root>
      <Item.Content>
        <Item.Title htmlFor="start-in-copy">Start chats in a separate copy</Item.Title>
        <Item.Description>Give each new chat its own Git worktree and branch</Item.Description>
      </Item.Content>
      <Switch
        id="start-in-copy"
        checked={enabled}
        onCheckedChange={(checked) => setting.set(checked ? "yes" : "no")}
      />
    </Item.Root>
  );
};

export const ProjectSettings = ({ project }: { readonly project: Project }) => (
  <>
    <Item.Group title="General">
      <Item.List>
        <Name project={project} />
        <IconField project={project} />
        <StartInCopy project={project} />
      </Item.List>
    </Item.Group>
    <Folders project={project} />
  </>
);
