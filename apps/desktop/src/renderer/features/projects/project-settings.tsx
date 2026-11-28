import {
  Delete02Icon,
  FolderAddIcon,
  FolderRemoveIcon,
  MoreHorizontalIcon,
} from "@hugeicons-pro/core-stroke-rounded";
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
} from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { KindIcon } from "#renderer/features/files/kind-icon.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { DeleteProjectDialog } from "./delete-project-dialog.tsx";
import { ProjectAvatar } from "./project-avatar.tsx";
import { forgetPlace } from "./project-memory.ts";
import { useFolderAction } from "./use-folder-action.ts";
import { useRenameProject } from "./use-rename-project.ts";

const Name = ({ project }: { readonly project: Project }) => {
  const rename = useRenameProject(project.id);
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
        onRename={rename}
      />
    </Item.Root>
  );
};

const IconField = ({ project }: { readonly project: Project }) => {
  const { mutations } = useStarlight();
  const setIcon = useMutation(mutations.setProjectIcon());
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

const LAST_SEGMENT = /[\\/][^\\/]*$/;

const Location = ({ path }: { readonly path: string }) => {
  const parent = path.replace(LAST_SEGMENT, "") || "/";
  const cut = Math.max(0, parent.search(LAST_SEGMENT));
  return (
    <Item.Description title={path} className="flex max-w-80">
      <span className="truncate">{parent.slice(0, cut)}</span>
      <span className="shrink-0">{parent.slice(cut)}</span>
    </Item.Description>
  );
};

const Folder = ({ projectId, mount }: { readonly projectId: string; readonly mount: Mount }) => {
  const { mutations } = useStarlight();
  const remove = useMutation(mutations.removeMount(projectId));
  const [removing, setRemoving] = useState(false);
  return (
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
          <Menu.Item icon={FolderRemoveIcon} onClick={() => setRemoving(true)}>
            Remove from Project…
          </Menu.Item>
        </Menu.Popup>
      </Menu.Root>
      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        action="Remove folder"
        subject={mount.name}
        message="Its files aren’t deleted."
        icon={FolderRemoveIcon}
        onConfirm={() => {
          forgetPlace(projectId);
          remove.mutate(mount.root);
        }}
      />
    </Item.Root>
  );
};

const Folders = ({ project }: { readonly project: Project }) => {
  const { mutations } = useStarlight();
  const add = useFolderAction(mutations.addMount(project.id));
  return (
    <Item.Group title="Folders">
      <Item.List>
        {project.mounts.map((mount) => (
          <Folder key={entryKey(mount.root)} projectId={project.id} mount={mount} />
        ))}
        <Item.Root className="min-h-12 py-2">
          <Button onClick={add.run} disabled={add.pending} className="-mx-2.5">
            <Icon icon={FolderAddIcon} className="text-subtle" />
            Add Folder…
          </Button>
        </Item.Root>
      </Item.List>
      {add.error ? <p className="px-4 text-sm text-danger">{add.error.message}</p> : null}
    </Item.Group>
  );
};

export const ProjectSettings = ({ project }: { readonly project: Project }) => {
  const [deleting, setDeleting] = useState(false);

  return (
    <>
      <Item.Group title="General">
        <Item.List>
          <Name project={project} />
          <IconField project={project} />
        </Item.List>
      </Item.Group>
      <Folders project={project} />
      <Item.Group title="Danger zone">
        <Item.List>
          <Item.Root>
            <Item.Content>
              <Item.Title>Delete project</Item.Title>
              <Item.Description>Your files aren’t deleted</Item.Description>
            </Item.Content>
            <Button intent="secondary" onClick={() => setDeleting(true)}>
              <Icon icon={Delete02Icon} />
              Delete…
            </Button>
          </Item.Root>
        </Item.List>
      </Item.Group>
      <DeleteProjectDialog project={project} open={deleting} onOpenChange={setDeleting} />
    </>
  );
};
