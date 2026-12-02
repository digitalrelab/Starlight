import { entryName, type FileId } from "@starlight/client";
import { FolderDownloadIcon } from "@starlight/icons";
import { useStore } from "@starlight/store";
import { IconButton, type IconButtonProps } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { FolderPicker } from "#renderer/features/files/folder-picker.tsx";
import { folderNameOf } from "#renderer/features/navigation/folder-names.ts";
import { defineLauncher } from "#renderer/features/navigation/launchers.ts";
import { useNewFileDirectory } from "#renderer/features/projects/project-memory.ts";
import { useToastSaved } from "#renderer/features/references/use-toast-saved.ts";
import { useStarlight } from "#renderer/lib/context.ts";

const NOUNS = { image: "Image", page: "Page" };

interface Props extends Pick<IconButtonProps, "size"> {
  readonly chatId: string;
  readonly projectId: string;
  readonly file: FileId;
  readonly kind: keyof typeof NOUNS;
  readonly name?: string;
}

export const SaveToProjectButton = ({
  chatId,
  projectId,
  file,
  kind,
  name = NOUNS[kind],
  ...props
}: Props) => {
  const { queries, mutations } = useStarlight();
  const toastSaved = useToastSaved();
  const [picking] = useState(defineLauncher);
  const open = useStore(picking);
  useEffect(() => () => picking.set(false), [picking]);
  const { data: project } = useQuery(queries.project(projectId));
  const directory = useNewFileDirectory(project);
  const save = useMutation({
    ...mutations.saveChatFile(chatId, file, name),
    onSuccess: (saved) => toastSaved(saved, `${NOUNS[kind]} saved to project`),
    meta: { failure: `Couldn’t save the ${kind}` },
  });
  return (
    <>
      <IconButton
        {...props}
        icon={FolderDownloadIcon}
        label="Save to Project…"
        disabled={!project}
        onClick={() => picking.set(true)}
      />
      {project && directory ? (
        <FolderPicker
          project={project}
          label={`Save ${kind} to…`}
          defaultName={folderNameOf(project, { ref: directory, name: entryName(directory) })}
          picked={null}
          open={open}
          onOpenChange={picking.set}
          onPick={(folder) => save.mutate(folder ?? directory)}
        />
      ) : null}
    </>
  );
};
