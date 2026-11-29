import { Copy01Icon, FolderDownloadIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { FileId } from "@starlight/client";
import { type ActionBar, type IconButton, toasts } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { fileBytes } from "#renderer/features/files/file-bytes.ts";
import { useNewFileDirectory } from "#renderer/features/projects/project-memory.ts";
import { useOpenEntry } from "#renderer/features/references/use-follow-link.ts";
import { useStarlight } from "#renderer/lib/context.ts";

interface ActionProps {
  readonly button: typeof IconButton | typeof ActionBar.Button;
  readonly chatId: string;
  readonly image: FileId;
}

const SaveAction = ({
  button: Button,
  chatId,
  projectId,
  image,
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
    <Button
      icon={FolderDownloadIcon}
      label="Save to Project"
      disabled={directory === null}
      onClick={() => {
        if (directory && !save.isPending) save.mutate(directory);
      }}
    />
  );
};

const CopyAction = ({ button: Button, chatId, image }: ActionProps) => {
  const { queries, queryClient } = useStarlight();
  const readImage = async () => {
    const source = await queryClient.fetchQuery(queries.chatImage(chatId, image));
    return new Blob([await queryClient.fetchQuery(fileBytes(source))], { type: "image/png" });
  };
  const copy = useMutation({
    mutationFn: () => navigator.clipboard.write([new ClipboardItem({ "image/png": readImage() })]),
    onSuccess: () => toasts.add({ title: "Image copied" }),
    meta: { failure: "Couldn’t copy the image" },
  });
  return <Button icon={Copy01Icon} label="Copy" onClick={() => copy.mutate()} />;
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
