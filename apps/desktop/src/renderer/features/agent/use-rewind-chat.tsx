import { Delete02Icon, PencilEdit01Icon } from "@hugeicons-pro/core-stroke-rounded";
import {
  type AgentProcess,
  type ChatMessage,
  imagesIn,
  promptTitle,
  type RemovableMessage,
} from "@starlight/client";
import { ConfirmDialog, type ConfirmDialogProps } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatList } from "#renderer/lib/format.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { textOf } from "./message-text.ts";
import { isLive } from "./processes/chat-processes.ts";
import { type ReturnedMessage, useEditMessage } from "./use-edit-message.ts";

export type RewindMessage = RemovableMessage & Pick<ChatMessage, "createdAt">;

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

const stoppingNotice = (processes: ReadonlyArray<AgentProcess>, { createdAt }: RewindMessage) => {
  const names = processes
    .filter((process) => isLive(process) && process.startedAt >= createdAt)
    .map(({ name }) => `“${reveal(name)}”`);
  return names.length === 0 ? "" : ` ${formatList(names)} will stop.`;
};

interface DialogProps extends Pick<ConfirmDialogProps, "open" | "onOpenChange" | "onConfirm"> {
  readonly request: RewindRequest;
  readonly processes: ReadonlyArray<AgentProcess>;
}

const RewindDialog = ({ request: { action, message }, processes, ...props }: DialogProps) => {
  const { effect, ...look } = LOOKS[action];
  return (
    <ConfirmDialog
      {...props}
      {...look}
      subject={promptTitle(textOf(message.parts), imagesIn(message.parts).length)}
      shortenSubject
      message={`${effect} and everything after it will be deleted, and the agent will forget them.${stoppingNotice(processes, message)} Files and other changes will stay as they are. This can’t be undone.`}
    />
  );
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

  const dialog = request ? (
    <RewindDialog
      request={request}
      processes={processes}
      open={open}
      onOpenChange={setOpen}
      onConfirm={() => (request.action === "edit" ? edit : remove).mutate(request.message)}
    />
  ) : null;

  return { ask, dialog };
};
