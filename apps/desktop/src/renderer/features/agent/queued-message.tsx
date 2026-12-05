import { ArrowUpIcon } from "@starlight/icons";
import { Button, IconButton } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { EditActions } from "./edit-actions.tsx";
import { MessageActions } from "./message-actions.tsx";

interface ActionsProps {
  readonly chatId: string;
  readonly messageId: string;
  readonly canSteer: boolean;
  readonly onEdit: () => void;
}

export const QueuedMessageActions = ({ chatId, messageId, canSteer, onEdit }: ActionsProps) => {
  const { mutations } = useStarlight();
  const send = useMutation({
    ...mutations.sendQueuedMessage(chatId),
    meta: { failure: "Couldn’t send the message" },
  });
  const remove = useMutation({
    ...mutations.removeQueuedMessage(chatId),
    meta: { failure: "Couldn’t delete the message" },
  });
  const disabled = send.isPending || remove.isPending;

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
        onEdit={onEdit}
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
