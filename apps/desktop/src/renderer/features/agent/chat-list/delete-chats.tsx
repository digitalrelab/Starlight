import { Delete02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { ConfirmDialog, toastFailure } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { createContext, type ReactNode, use, useState } from "react";
import { chatDraft, discardDraftChat } from "#renderer/features/agent/chat-drafts.ts";
import { newChatLink } from "#renderer/features/navigation/chat-links.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatCount } from "#renderer/lib/format.ts";
import { useOpenChatItemId } from "./chat-items.ts";

interface Deletion {
  readonly projectId: string | null;
  readonly title?: string;
  readonly chats: ReadonlyArray<string>;
  readonly drafts: ReadonlyArray<string>;
}

interface Props extends Deletion {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

const toastUndeleted = (count: number, reason: string) =>
  toastFailure(`Couldn’t delete ${formatCount(count, "chat")}`, reason);

const actionOf = (chats: number, drafts: number) => {
  if (chats === 0) return drafts === 1 ? "Discard draft" : "Discard drafts";
  if (drafts > 0) return "Delete items";
  return chats === 1 ? "Delete chat" : "Delete chats";
};

const DeleteChatsDialog = ({ projectId, title, chats, drafts, open, onOpenChange }: Props) => {
  const { mutations } = useStarlight();
  const navigate = useNavigate();
  const openId = useOpenChatItemId();
  const remove = useMutation({
    ...mutations.deleteChats(),
    onSuccess: (deleted, requested) => {
      for (const id of deleted) chatDraft(id).set("");
      const undeleted = requested.length - deleted.length;
      if (undeleted > 0) toastUndeleted(undeleted, "Try deleting again.");
    },
    onError: (error, requested) => toastUndeleted(requested.length, error.message),
  });
  const counts = [
    ...(chats.length > 0 ? [formatCount(chats.length, "chat")] : []),
    ...(drafts.length > 0 ? [formatCount(drafts.length, "draft")] : []),
  ];

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      action={actionOf(chats.length, drafts.length)}
      subject={title ?? counts.join(" and ")}
      message={
        chats.length === 0
          ? "Unsent text is discarded for good."
          : "Messages and unsent text are deleted for good. Any reply in progress stops."
      }
      icon={Delete02Icon}
      onConfirm={async () => {
        if (openId !== undefined && (chats.includes(openId) || drafts.includes(openId))) {
          await navigate(newChatLink(projectId));
        }
        for (const id of drafts) discardDraftChat(id);
        if (chats.length > 0) remove.mutate(chats);
      }}
    />
  );
};

const ConfirmDeleteChats = createContext<((deletion: Deletion) => void) | null>(null);

export const useConfirmDeleteChats = () => {
  const confirm = use(ConfirmDeleteChats);
  if (confirm === null) throw new Error("useConfirmDeleteChats needs a DeleteChatsProvider");
  return confirm;
};

export const DeleteChatsProvider = ({ children }: { readonly children: ReactNode }) => {
  const [deletion, setDeletion] = useState<Deletion>({ projectId: null, chats: [], drafts: [] });
  const [open, setOpen] = useState(false);
  const confirm = (next: Deletion) => {
    setDeletion(next);
    setOpen(true);
  };

  return (
    <ConfirmDeleteChats value={confirm}>
      {children}
      <DeleteChatsDialog {...deletion} open={open} onOpenChange={setOpen} />
    </ConfirmDeleteChats>
  );
};
