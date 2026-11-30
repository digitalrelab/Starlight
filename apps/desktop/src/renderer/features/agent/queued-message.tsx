import { ArrowUp02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { RemovableMessage } from "@starlight/client";
import { Button, IconButton } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { MessageActions } from "./message-actions.tsx";
import { type ReturnedMessage, useEditMessage } from "./use-edit-message.ts";

interface ActionsProps {
  readonly chatId: string;
  readonly message: RemovableMessage;
  readonly onEdit: (returned: ReturnedMessage) => void;
}

export const QueuedMessageActions = ({ chatId, message, onEdit }: ActionsProps) => {
  const { mutations } = useStarlight();
  const send = useMutation({
    ...mutations.sendQueuedMessage(chatId),
    meta: { failure: "Couldn’t send the message" },
  });
  const removal = mutations.removeQueuedMessage(chatId);
  const remove = useMutation({ ...removal, meta: { failure: "Couldn’t delete the message" } });
  const edit = useEditMessage(chatId, removal, onEdit);
  const disabled = send.isPending || remove.isPending || edit.isPending;

  return (
    <MessageActions
      disabled={disabled}
      onEdit={() => edit.mutate(message)}
      onDelete={() => remove.mutate(message)}
    >
      <IconButton
        size="sm"
        icon={ArrowUp02Icon}
        label="Send now"
        disabled={disabled}
        onClick={() => send.mutate(message.id)}
      />
    </MessageActions>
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
