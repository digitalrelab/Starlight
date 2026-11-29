import { Copy01Icon, FolderDownloadIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { FileId } from "@starlight/client";
import { IconButton, type IconButtonProps, toasts } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { fetchFile } from "#renderer/features/files/fetch-file.ts";
import { useNewFileDirectory } from "#renderer/features/projects/project-memory.ts";
import { useOpenEntry } from "#renderer/features/references/use-follow-link.ts";
import { useStarlight } from "#renderer/lib/context.ts";

interface ActionProps {
  readonly size: NonNullable<IconButtonProps["size"]>;
  readonly chatId: string;
  readonly imageId: FileId;
}

const SaveAction = ({ size, chatId, projectId, imageId }: ActionProps & { readonly projectId: string }) => {
  const { queries, mutations, queryClient } = useStarlight();
  const open = useOpenEntry();
  const { data: project } = useQuery(queries.project(projectId));
  const directory = useNewFileDirectory(project);
  const saveImage = mutations.saveChatImage(chatId, imageId);
  const save = useMutation({
    ...saveImage,
    onSuccess: (saved) => {
      const toast = toasts.add({
        title: "Image saved to project",
        actionProps: {
          children: "Open",
          onClick: () => {
            toasts.close(toast);
            void open(saved);
          },
        },
      });
    },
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
  const { queries, queryClient } = useStarlight();
  const readImage = async () => {
    const source = await queryClient.fetchQuery(queries.chatImage(chatId, imageId));
    return (await fetchFile(source)).blob();
  };
  const copy = useMutation({
    mutationFn: () => navigator.clipboard.write([new ClipboardItem({ "image/png": readImage() })]),
    onSuccess: () => toasts.add({ title: "Image copied" }),
    meta: { failure: "Couldn’t copy the image" },
  });
  return <IconButton size={size} icon={Copy01Icon} label="Copy" onClick={() => copy.mutate()} />;
};

export const GeneratedImageActions = ({
  projectId,
  ...action
}: ActionProps & { readonly projectId: string | null }) => (
  <>
    {projectId === null ? null : <SaveAction {...action} projectId={projectId} />}
    <CopyAction {...action} />
  </>
);
