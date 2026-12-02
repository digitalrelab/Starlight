import type { ChatMessage } from "@starlight/client";
import { ArrowUpIcon } from "@starlight/icons";
import { Button, IconButton } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { chatDraft } from "./chat-drafts.ts";
import { deleteDraftImages } from "./draft-images.ts";
import { EditActions } from "./edit-actions.tsx";
import { MessageActions } from "./message-actions.tsx";
import { type DraftContent, useCopyToDraft } from "./use-copy-to-draft.ts";

interface ActionsProps {
  readonly chatId: string;
  readonly message: Pick<ChatMessage, "id" | "parts">;
  readonly canSteer: boolean;
  readonly onEdit: (content: DraftContent) => void;
}

export const QueuedMessageActions = ({ chatId, message, canSteer, onEdit }: ActionsProps) => {
  const { id: messageId, parts } = message;
  const { mutations } = useStarlight();
  const copyToDraft = useCopyToDraft(chatId);
  const send = useMutation({
    ...mutations.sendQueuedMessage(chatId),
    meta: { failure: "Couldn’t send the message" },
  });
  const removal = mutations.removeQueuedMessage(chatId);
  const remove = useMutation({ ...removal, meta: { failure: "Couldn’t delete the message" } });
  const edit = useMutation({
    ...removal,
    onMutate: () => copyToDraft(parts, chatDraft(chatId)),
    onSuccess: (removed, _, copied) => {
      if (removed) onEdit(copied);
      else deleteDraftImages(copied.imageIds);
    },
    onError: (_error, _id, copied) => deleteDraftImages(copied?.imageIds ?? []),
    meta: { failure: "Couldn’t edit the message" },
  });
  const disabled = send.isPending || remove.isPending || edit.isPending;

  return (
    <MessageActions>
      {canSteer ? (
        <IconButton
          size="sm"
          icon={ArrowUpIcon}
          label="Send now"
          disabled={disabled}
          onClick={() => send.mutate(messageId)}
        />
      ) : null}
      <EditActions
        disabled={disabled}
        deleteLabel="Delete"
        onEdit={() => edit.mutate(messageId)}
        onDelete={() => remove.mutate(messageId)}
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
