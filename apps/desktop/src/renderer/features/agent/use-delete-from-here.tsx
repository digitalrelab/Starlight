import { Delete02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { type AgentProcess, type ChatMessage, imagesIn, promptTitle } from "@starlight/client";
import { ConfirmDialog } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { textOf } from "./message-text.ts";
import { stoppingNames } from "./processes/stopping-names.ts";

export const DELETE_FROM_HERE = "Delete from here";

export const useDeleteFromHere = (
  chatId: string,
  processes: ReadonlyArray<AgentProcess>,
  onDelete: () => void,
) => {
  const { mutations } = useStarlight();
  const [message, setMessage] = useState<ChatMessage | null>(null);
  const [open, setOpen] = useState(false);
  const { mutate } = useMutation({
    ...mutations.rewindChat(chatId),
    onSuccess: onDelete,
    meta: { failure: "Couldn’t delete the messages" },
  });

  const ask = (next: ChatMessage) => {
    setMessage(next);
    setOpen(true);
  };

  const stopping = message && stoppingNames(processes, message.createdAt);
  const outcome =
    stopping === null
      ? "Files and everything else stay."
      : `${stopping} will stop, but files and everything else stay.`;
  const dialog = message ? (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      action={DELETE_FROM_HERE}
      subject={promptTitle(textOf(message.parts), imagesIn(message.parts).length)}
      shortenSubject
      message={`You and the agent will lose this and later messages. ${outcome} This can’t be undone.`}
      icon={Delete02Icon}
      onConfirm={() => mutate(message.id)}
    />
  ) : null;

  return { ask, dialog };
};
