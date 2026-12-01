import { DEFAULT_NOTES_FOLDER, entryName, type Project } from "@starlight/client";
import { useStore } from "@starlight/store";
import { Button, Item, Tooltip } from "@starlight/ui";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { FolderPicker, type PickedFolder } from "#renderer/features/files/folder-picker.tsx";
import { KindIcon } from "#renderer/features/files/kind-icon.tsx";
import { folderNameOf } from "#renderer/features/navigation/folder-names.ts";
import { defineLauncher } from "#renderer/features/navigation/launchers.ts";
import { useStarlight } from "#renderer/lib/context.ts";

const isPicking = defineLauncher();

export const NotesSettings = ({ project }: { readonly project: Project }) => {
  const { queries, mutations } = useStarlight();
  const { data: folder } = useSuspenseQuery(queries.notesFolder(project.id));
  const { mutate: setFolder } = useMutation({
    ...mutations.setNotesFolder(project.id),
    meta: { failure: "Couldn’t change the notes folder" },
  });
  useEffect(() => () => isPicking.set(false), []);

  const picked: PickedFolder | null = folder && {
    entry: {
      ref: folder.ref,
      name: folderNameOf(project, { ref: folder.ref, name: entryName(folder.ref) }),
    },
    folders: folder.folders,
    missing: folder.missing,
  };
  const name = picked?.entry.name ?? DEFAULT_NOTES_FOLDER;
  const path = picked ? [...picked.folders, name].join(" / ") : undefined;

  return (
    <Item.Group title="Notes">
      <Item.List>
        <Item.Root>
          <Item.Content>
            <Item.Title>Save notes to</Item.Title>
            {picked?.missing ? (
              <Item.Description className="text-danger">
                This folder can’t be found, so notes can’t be saved
              </Item.Description>
            ) : (
              <Item.Description>Text you save from chats goes in this folder</Item.Description>
            )}
          </Item.Content>
          <Tooltip label={path}>
            <Button
              intent="secondary"
              aria-label={`Change notes folder, ${name}`}
              aria-description={path}
              className="max-w-1/2 min-w-0"
              onClick={() => isPicking.set(true)}
            >
              <KindIcon kind="folder" />
              <span className="truncate">{name}</span>
            </Button>
          </Tooltip>
        </Item.Root>
      </Item.List>
      <FolderPicker
        project={project}
        label="Choose a folder for notes…"
        defaultName={DEFAULT_NOTES_FOLDER}
        picked={picked}
        open={useStore(isPicking)}
        onOpenChange={isPicking.set}
        onPick={setFolder}
      />
    </Item.Group>
  );
};
