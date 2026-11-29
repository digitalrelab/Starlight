import { ArrowUp02Icon, Delete02Icon, PencilEdit01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { ChatMessage } from "@starlight/client";
import { Button, IconButton } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { fetchFile } from "#renderer/features/files/fetch-file.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { chatDraft } from "./chat-drafts.ts";
import { deleteDraftImages, saveDraftImages } from "./draft-images.ts";
import { imagesOf, textOf } from "./message-parts.ts";

export interface ReturnedMessage {
  readonly text: string;
  readonly imageIds: ReadonlyArray<string>;
}

interface ActionsProps {
  readonly chatId: string;
  readonly message: Pick<ChatMessage, "id" | "parts">;
  readonly replying: boolean;
  readonly onEdit: (returned: ReturnedMessage) => void;
}

export const QueuedMessageActions = ({ chatId, message, replying, onEdit }: ActionsProps) => {
  const { id: messageId, parts } = message;
  const { queries, mutations, queryClient } = useStarlight();
  const copyImages = async () => {
    const images = await Promise.all(
      imagesOf(parts).map(async (image) => {
        const source = await queryClient.fetchQuery(queries.chatImage(chatId, image));
        return (await fetchFile(source)).blob();
      }),
    );
    return saveDraftImages(chatDraft(chatId), images);
  };
  const send = useMutation({
    ...mutations.sendQueuedMessage(chatId),
    meta: { failure: "Couldn’t send the message" },
  });
  const removal = mutations.removeQueuedMessage(chatId);
  const remove = useMutation({ ...removal, meta: { failure: "Couldn’t delete the message" } });
  const edit = useMutation({
    ...removal,
    onMutate: copyImages,
    onSuccess: (removed, _, imageIds) => {
      if (removed) onEdit({ text: textOf(parts), imageIds });
      else deleteDraftImages(imageIds);
    },
    onError: (_error, _id, imageIds = []) => deleteDraftImages(imageIds),
    meta: { failure: "Couldn’t edit the message" },
  });
  const disabled = send.isPending || remove.isPending || edit.isPending;

  return (
    <div className="flex opacity-0 transition-opacity group-focus-within/message:opacity-100 group-hover/message:opacity-100">
      <IconButton
        size="sm"
        icon={ArrowUp02Icon}
        label={replying ? "Stop and send now" : "Send now"}
        disabled={disabled}
        onClick={() => send.mutate(messageId)}
      />
      <IconButton
        size="sm"
        icon={PencilEdit01Icon}
        label="Edit"
        disabled={disabled}
        onClick={() => edit.mutate(messageId)}
      />
      <IconButton
        size="sm"
        icon={Delete02Icon}
        label="Delete"
        disabled={disabled}
        onClick={() => remove.mutate(messageId)}
      />
    </div>
  );
};

export const QueuePaused = ({ chatId }: { readonly chatId: string }) => {
  const { mutations } = useStarlight();
  const { mutate: resume, isPending } = useMutation({
    ...mutations.resumeQueue(),
    meta: { failure: "Couldn’t resume the queue" },
  });
  return (
    <div className="flex items-center gap-1 self-end text-subtle">
      Queue paused
      <Button disabled={isPending} onClick={() => resume(chatId)}>
        Resume
      </Button>
    </div>
  );
};
