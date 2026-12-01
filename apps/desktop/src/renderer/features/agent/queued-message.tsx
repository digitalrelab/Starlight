import { ArrowUp02Icon, Delete02Icon, PencilEdit01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { type ChatMessage, imagesIn } from "@starlight/client";
import { Button, IconButton } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { chatDraft } from "./chat-drafts.ts";
import { useReadChatImage } from "./chat-image.ts";
import { deleteDraftImages, loadDraftImages } from "./draft-images.ts";
import { toDraftText } from "./image-references.ts";
import { MessageActions } from "./message-actions.tsx";
import { textOf } from "./message-text.ts";

export interface ReturnedMessage {
  readonly text: string;
  readonly imageIds: ReadonlyArray<string>;
}

interface ActionsProps {
  readonly chatId: string;
  readonly message: Pick<ChatMessage, "id" | "parts">;
  readonly onEdit: (returned: ReturnedMessage) => void;
}

export const QueuedMessageActions = ({ chatId, message, onEdit }: ActionsProps) => {
  const { id: messageId, parts } = message;
  const { mutations } = useStarlight();
  const readImage = useReadChatImage();
  const copyImages = () =>
    loadDraftImages(
      chatDraft(chatId),
      imagesIn(parts).map(
        ({ file }) =>
          () =>
            readImage(chatId, file),
      ),
    );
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
      if (removed) onEdit({ text: toDraftText(textOf(parts), imageIds), imageIds });
      else deleteDraftImages(imageIds);
    },
    onError: (_error, _id, imageIds = []) => deleteDraftImages(imageIds),
    meta: { failure: "Couldn’t edit the message" },
  });
  const disabled = send.isPending || remove.isPending || edit.isPending;

  return (
    <MessageActions>
      <IconButton
        size="sm"
        icon={ArrowUp02Icon}
        label="Send now"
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
    </MessageActions>
  );
};

interface PausedProps {
  readonly chatId: string;
  readonly resumable: boolean;
}

export const QueuePaused = ({ chatId, resumable }: PausedProps) => {
  const { mutations } = useStarlight();
  const { mutate: resume, isPending } = useMutation({
    ...mutations.resumeQueue(),
    meta: { failure: "Couldn’t resume the queue" },
  });
  return (
    <div className="flex items-center gap-1 self-end text-subtle">
      Queue paused
      {resumable ? (
        <Button disabled={isPending} onClick={() => resume(chatId)}>
          Resume
        </Button>
      ) : null}
    </div>
  );
};
