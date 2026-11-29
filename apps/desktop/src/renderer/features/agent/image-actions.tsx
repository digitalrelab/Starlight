import { Copy01Icon, FolderDownloadIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { FileId } from "@starlight/client";
import { IconButton, type IconButtonProps, toasts } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNewFileDirectory } from "#renderer/features/projects/project-memory.ts";
import { useOpenEntry } from "#renderer/features/references/use-follow-link.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { fileUrl } from "#shared/files.ts";

interface ActionProps extends Pick<IconButtonProps, "size" | "bare"> {
  readonly chatId: string;
  readonly image: FileId;
}

const SaveAction = ({
  chatId,
  projectId,
  image,
  ...button
}: ActionProps & { readonly projectId: string }) => {
  const { queries, mutations } = useStarlight();
  const open = useOpenEntry();
  const { data: project } = useQuery(queries.project(projectId));
  const directory = useNewFileDirectory(project);
  const save = useMutation({
    ...mutations.saveChatImage(chatId, image),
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
      {...button}
      icon={FolderDownloadIcon}
      label="Save to Project"
      disabled={directory === null || save.isPending}
      onClick={() => directory && save.mutate(directory)}
    />
  );
};

const CopyAction = ({ chatId, image, ...button }: ActionProps) => {
  const { queries, queryClient } = useStarlight();
  const readImage = async () => {
    const { token } = await queryClient.fetchQuery(queries.chatImage(chatId, image));
    return (await fetch(fileUrl(token))).blob();
  };
  const copy = useMutation({
    mutationFn: () => navigator.clipboard.write([new ClipboardItem({ "image/png": readImage() })]),
    onSuccess: () => toasts.add({ title: "Image copied" }),
    meta: { failure: "Couldn’t copy the image" },
  });
  return (
    <IconButton
      {...button}
      icon={Copy01Icon}
      label="Copy"
      disabled={copy.isPending}
      onClick={() => copy.mutate()}
    />
  );
};

export const ImageActions = ({
  projectId,
  ...action
}: ActionProps & { readonly projectId: string | null }) => (
  <>
    {projectId === null ? null : <SaveAction {...action} projectId={projectId} />}
    <CopyAction {...action} />
  </>
);
