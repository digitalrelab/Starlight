import type { FileId } from "@starlight/client";
import { FolderDownloadIcon } from "@starlight/icons";
import { IconButton, type IconButtonProps } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNewFileDirectory } from "#renderer/features/projects/project-memory.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { useToastSaved } from "./use-toast-saved.ts";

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
  const { queries, mutations, queryClient } = useStarlight();
  const toastSaved = useToastSaved();
  const { data: project } = useQuery(queries.project(projectId));
  const directory = useNewFileDirectory(project);
  const saveFile = mutations.saveChatFile(chatId, file, name);
  const save = useMutation({
    ...saveFile,
    onSuccess: (saved) => toastSaved(saved, `${NOUNS[kind]} saved to project`),
    meta: { failure: `Couldn’t save the ${kind}` },
  });
  return (
    <IconButton
      {...props}
      icon={FolderDownloadIcon}
      label="Save to Project"
      disabled={directory === null}
      onClick={() => {
        const saving = queryClient.isMutating({ mutationKey: saveFile.mutationKey }) > 0;
        if (directory && !saving) save.mutate(directory);
      }}
    />
  );
};
