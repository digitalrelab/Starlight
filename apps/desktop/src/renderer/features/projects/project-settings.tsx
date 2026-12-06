import { entryName, type Project } from "@starlight/client";
import { AvatarPicker, Button, Item, RenameDialog, Tooltip } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { KindIcon } from "#renderer/features/files/kind-icon.tsx";
import { Location } from "#renderer/features/files/location.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { ShowInFileManagerButton, useShowInFileManager } from "#renderer/lib/file-manager.tsx";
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

const Folder = ({ project }: { readonly project: Project }) => {
  const { mutations } = useStarlight();
  const { ref } = project.folder;
  const show = useShowInFileManager();
  const change = useFolderAction(
    "Couldn’t change the folder",
    mutations.changeProjectFolder(project.id),
    () => forgetPlace(project.id),
  );
  return (
    <Item.Root>
      <Item.Main>
        <Item.Media>
          <KindIcon kind="folder" />
        </Item.Media>
        <Tooltip label={ref.id} onlyWhenCutOff>
          <Item.Content>
            <Item.Title className="truncate">{entryName(ref)}</Item.Title>
            <Location path={ref.id} />
          </Item.Content>
        </Tooltip>
      </Item.Main>
      <ShowInFileManagerButton onClick={() => show(ref)} />
      <Button intent="secondary" onClick={change.choose} disabled={change.pending} className="shrink-0">
        Change Folder…
      </Button>
    </Item.Root>
  );
};

export const ProjectSettings = ({ project }: { readonly project: Project }) => (
  <Item.Group title="General">
    <Item.List>
      <Name project={project} />
      <IconField project={project} />
      <Folder project={project} />
    </Item.List>
  </Item.Group>
);
