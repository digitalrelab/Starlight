import { FolderDownloadIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { FileId } from "@starlight/client";
import { CopyButton, IconButton, type IconButtonProps } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNewFileDirectory } from "#renderer/features/projects/project-memory.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { convertImage } from "#renderer/lib/convert-image.ts";
import { useReadChatImage } from "./chat-image.ts";
import { useToastSaved } from "./use-toast-saved.ts";

const PNG = "image/png";

interface ActionProps {
  readonly size: NonNullable<IconButtonProps["size"]>;
  readonly chatId: string;
  readonly imageId: FileId;
}

interface SaveProps extends ActionProps {
  readonly projectId: string;
}

const SaveAction = ({ size, chatId, projectId, imageId }: SaveProps) => {
  const { queries, mutations, queryClient } = useStarlight();
  const toastSaved = useToastSaved();
  const { data: project } = useQuery(queries.project(projectId));
  const directory = useNewFileDirectory(project);
  const saveImage = mutations.saveChatImage(chatId, imageId);
  const save = useMutation({
    ...saveImage,
    onSuccess: (saved) => toastSaved(saved, "Image saved to project"),
    meta: { failure: "Couldn’t save the image" },
  });
  return (
    <IconButton
      size={size}
      icon={FolderDownloadIcon}
      label="Save to Project"
      disabled={directory === null}
      onClick={() => {
        const saving = queryClient.isMutating({ mutationKey: saveImage.mutationKey }) > 0;
        if (directory && !saving) save.mutate(directory);
      }}
    />
  );
};

const CopyAction = ({ size, chatId, imageId }: ActionProps) => {
  const readImage = useReadChatImage();
  const readPng = async () => {
    const image = await readImage(chatId, imageId);
    return image.type === PNG ? image : convertImage(image, { type: PNG });
  };
  return (
    <CopyButton
      size={size}
      failure="Couldn’t copy the image"
      copy={() => navigator.clipboard.write([new ClipboardItem({ [PNG]: readPng() })])}
    />
  );
};

export const ChatImageActions = (props: SaveProps) => (
  <>
    <SaveAction {...props} />
    <CopyAction {...props} />
  </>
);
