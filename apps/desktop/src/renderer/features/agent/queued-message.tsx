import { ArrowUp02Icon, Delete02Icon, PencilEdit01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Button, IconButton } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { DELIVERY_LABELS } from "./delivery.ts";

interface ActionsProps {
  readonly chatId: string;
  readonly messageId: string;
  readonly replying: boolean;
  readonly onEdit: () => void;
}

export const QueuedMessageActions = ({ chatId, messageId, replying, onEdit }: ActionsProps) => {
  const { mutations } = useStarlight();
  const send = useMutation({
    ...mutations.sendQueuedMessage(chatId),
    meta: { failure: "Couldn’t send the message" },
  });
  const removal = mutations.removeQueuedMessage(chatId);
  const remove = useMutation({ ...removal, meta: { failure: "Couldn’t delete the message" } });
  const edit = useMutation({
    ...removal,
    onSuccess: (removed) => {
      if (removed) onEdit();
    },
    meta: { failure: "Couldn’t edit the message" },
  });
  const disabled = send.isPending || remove.isPending || edit.isPending;

  return (
    <div className="flex opacity-0 transition-opacity group-focus-within/message:opacity-100 group-hover/message:opacity-100">
      {replying ? (
        <Button
          className="h-control-sm px-2 text-sm text-subtle"
          disabled={disabled}
          onClick={() => send.mutate(messageId)}
        >
          {DELIVERY_LABELS.steer}
        </Button>
      ) : (
        <IconButton
          size="sm"
          icon={ArrowUp02Icon}
          label="Send now"
          disabled={disabled}
          onClick={() => send.mutate(messageId)}
        />
      )}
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

export const SteeringStatus = () => (
  <p className="flex h-control-sm items-center text-sm text-subtlest">Waiting for the agent to read it…</p>
);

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
