import { Delete02Icon, PencilEdit01Icon } from "@hugeicons-pro/core-stroke-rounded";
import {
  type AgentProcess,
  type ChatMessage,
  imagesIn,
  promptTitle,
  replaceImageReferences,
} from "@starlight/client";
import { ConfirmDialog } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatList } from "#renderer/lib/format.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { textOf } from "./message-text.ts";
import { isLive } from "./processes/chat-processes.ts";
import { type ReturnedMessage, useEditMessage } from "./use-edit-message.ts";

export type RewindMessage = Pick<ChatMessage, "id" | "parts" | "createdAt">;

export interface RewindRequest {
  readonly action: "edit" | "delete";
  readonly message: RewindMessage;
}

const LOOKS = {
  edit: {
    action: "Edit message",
    icon: PencilEdit01Icon,
    effect: "This message will go back to the message box. It",
  },
  delete: { action: "Delete message", icon: Delete02Icon, effect: "This message" },
};

const titleOf = ({ parts }: RewindMessage) =>
  promptTitle(
    replaceImageReferences(textOf(parts), (_, label) => label),
    imagesIn(parts).length,
  );

const stoppingNotice = (processes: ReadonlyArray<AgentProcess>, { createdAt }: RewindMessage) => {
  const names = processes
    .filter((process) => isLive(process) && process.startedAt >= createdAt)
    .map(({ name }) => `“${reveal(name)}”`);
  return names.length === 0 ? "" : ` ${formatList(names)} will stop.`;
};

export const useRewindChat = (
  chatId: string,
  processes: ReadonlyArray<AgentProcess>,
  onEdit: (returned: ReturnedMessage) => void,
  onDelete: () => void,
) => {
  const { mutations } = useStarlight();
  const [request, setRequest] = useState<RewindRequest | null>(null);
  const [open, setOpen] = useState(false);
  const rewind = mutations.rewindChat(chatId);
  const remove = useMutation({
    ...rewind,
    onSuccess: onDelete,
    meta: { failure: "Couldn’t delete the message" },
  });
  const edit = useEditMessage(chatId, rewind, onEdit);

  const ask = (next: RewindRequest) => {
    setRequest(next);
    setOpen(true);
  };

  const dialog = () => {
    if (!request) return null;
    const { message } = request;
    const { action, icon, effect } = LOOKS[request.action];
    const { mutate } = request.action === "edit" ? edit : remove;
    return (
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        action={action}
        subject={titleOf(message)}
        shortenSubject
        message={`${effect} and everything after it will be deleted, and the agent will forget them.${stoppingNotice(processes, message)} Files and other changes will stay as they are. This can’t be undone.`}
        icon={icon}
        onConfirm={() => mutate(message)}
      />
    );
  };

  return { ask, pending: remove.isPending || edit.isPending, dialog: dialog() };
};
