import { Delete02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { ConfirmDialog, toastFailure } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useNavigate, useParams } from "@tanstack/react-router";
import { createContext, type ReactNode, use, useState } from "react";
import { chatDraft, discardDraftChat } from "#renderer/features/agent/chat-drafts.ts";
import { formatChats } from "#renderer/features/agent/format-chats.ts";
import { newChatLink } from "#renderer/features/navigation/chat-links.ts";
import { useToastKeptCopies, useUnsavedCopies } from "#renderer/features/worktrees/use-unsaved-copies.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatCount } from "#renderer/lib/format.ts";
import { useOpenChatItemId } from "./chat-items.ts";

interface Deletion {
  readonly title?: string;
  readonly chats: ReadonlyArray<string>;
  readonly drafts: ReadonlyArray<string>;
}

const NOTHING: Deletion = { chats: [], drafts: [] };

interface Props extends Deletion {
  readonly onClose: () => void;
}

const toastUndeleted = (count: number, reason: string) =>
  toastFailure(`Couldn’t delete ${formatCount(count, "chat")}`, reason);

const actionOf = (chats: number, drafts: number) => {
  if (chats === 0) return drafts === 1 ? "Discard draft" : "Discard drafts";
  if (drafts > 0) return "Delete items";
  return chats === 1 ? "Delete chat" : "Delete chats";
};

const DeleteChatsDialog = ({ title, chats, drafts, onClose }: Props) => {
  const { mutations } = useStarlight();
  const navigate = useNavigate();
  const { projectId } = useParams({ strict: false });
  const openId = useOpenChatItemId();
  const { unsaved, notice } = useUnsavedCopies(chats, chats.length > 0);
  const toastKept = useToastKeptCopies();
  const remove = useMutation({
    ...mutations.deleteChats(),
    onSuccess: ({ deleted, kept }, { chatIds }) => {
      for (const id of deleted) chatDraft(id).set("");
      toastKept(kept);
      const undeleted = chatIds.length - deleted.length;
      if (undeleted > 0) toastUndeleted(undeleted, "Try deleting again.");
    },
    onError: (error, { chatIds }) => toastUndeleted(chatIds.length, error.message),
  });

  const confirm = async (discard: ReadonlyArray<string>) => {
    if (projectId && openId && (chats.includes(openId) || drafts.includes(openId))) {
      await navigate(newChatLink(projectId));
    }
    for (const id of drafts) discardDraftChat(id);
    if (chats.length > 0) remove.mutate({ chatIds: chats, discard });
  };

  return (
    <ConfirmDialog
      open={chats.length + drafts.length > 0}
      onOpenChange={onClose}
      action={actionOf(chats.length, drafts.length)}
      subject={title ?? formatChats(chats.length, drafts.length)}
      shortenSubject
      message={`This can’t be undone.${notice}`}
      icon={Delete02Icon}
      onConfirm={() => confirm([])}
      alternative={
        unsaved.length > 0
          ? { action: "Delete unsaved work too", onConfirm: () => confirm(unsaved) }
          : undefined
      }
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
  const [deletion, setDeletion] = useState(NOTHING);

  return (
    <ConfirmDeleteChats value={setDeletion}>
      {children}
      <DeleteChatsDialog {...deletion} onClose={() => setDeletion(NOTHING)} />
    </ConfirmDeleteChats>
  );
};
