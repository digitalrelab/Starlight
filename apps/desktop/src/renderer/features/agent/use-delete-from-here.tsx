import { Delete02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { type ChatDetail, type ChatMessage, isUpdate } from "@starlight/client";
import { ConfirmDialog, useHeld } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatCount } from "#renderer/lib/format.ts";
import { stoppingNames } from "./processes/stopping-names.ts";

export const DELETE_FROM_HERE = "Delete from here";

const countMessagesFrom = ({ messages, draft, queue }: ChatDetail, messageId: string) => {
  const start = messages.findIndex(({ id }) => id === messageId);
  const sent = messages.slice(start).filter((message) => !isUpdate(message));
  return sent.length + (draft ? 1 : 0) + queue.messages.length;
};

export const useDeleteFromHere = (detail: ChatDetail, onDelete: () => void) => {
  const { mutations } = useStarlight();
  const [message, setMessage] = useState<ChatMessage | null>(null);
  const [open, setOpen] = useState(false);
  const { mutate } = useMutation({
    ...mutations.rewindChat(detail.chat.id),
    onSuccess: onDelete,
    meta: { failure: "Couldn’t delete the messages" },
  });

  const ask = (next: ChatMessage) => {
    setMessage(next);
    setOpen(true);
  };

  const count = useHeld(open && message ? countMessagesFrom(detail, message.id) : 0, !open);
  const stopping = useHeld(
    open && message ? stoppingNames(detail.processes, message.createdAt) : null,
    !open,
  );
  const outcome =
    stopping === null
      ? "Files and everything else stay."
      : `${stopping} will stop, but files and everything else stay.`;
  const dialog = message ? (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      action={DELETE_FROM_HERE}
      subject={formatCount(count, "message")}
      message={`You and the agent will lose this and later messages. ${outcome} This can’t be undone.`}
      icon={Delete02Icon}
      onConfirm={() => mutate(message.id)}
    />
  ) : null;

  return { ask, dialog };
};
