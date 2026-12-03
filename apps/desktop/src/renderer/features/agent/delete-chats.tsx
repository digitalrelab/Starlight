import { TrashIcon } from "@starlight/icons";
import { ConfirmDialog, toastFailure } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useNavigate, useParams } from "@tanstack/react-router";
import { createContext, type ReactNode, use, useState } from "react";
import { newChatLink } from "#renderer/features/navigation/chat-links.ts";
import { useCopyDeletion } from "#renderer/features/worktrees/use-copy-deletion.ts";
import { useToastKeptCopies } from "#renderer/features/worktrees/use-toast-kept-copies.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatCount } from "#renderer/lib/format.ts";
import { deleteChatDraft, discardDraft, isDraftChat } from "./chat-drafts.ts";
import { formatChats } from "./format-chats.ts";
import { useRunningNotice } from "./processes/use-running-notice.ts";
import { useOpenChatOrDraftId } from "./use-open-chat-or-draft-id.ts";

interface Deletion {
  readonly title?: string;
  readonly chatIds: ReadonlyArray<string>;
  readonly draftIds: ReadonlyArray<string>;
}

const NOTHING: Deletion = { chatIds: [], draftIds: [] };

interface Props extends Deletion {
  readonly onClose: () => void;
}

const toastUndeleted = (count: number, reason: string) =>
  toastFailure(`Couldn’t delete ${formatCount(count, "chat")}`, reason);

const actionOf = (chatCount: number, draftCount: number) => {
  if (chatCount === 0) return draftCount === 1 ? "Discard draft" : "Discard drafts";
  if (draftCount > 0) return "Delete items";
  return chatCount === 1 ? "Delete chat" : "Delete chats";
};

const DeleteChatsDialog = ({ title, chatIds, draftIds, onClose }: Props) => {
  const { mutations } = useStarlight();
  const navigate = useNavigate();
  const { projectId } = useParams({ strict: false });
  const openId = useOpenChatOrDraftId();
  const toastKept = useToastKeptCopies();
  const remove = useMutation({
    ...mutations.deleteChats(),
    onSuccess: ({ deleted, kept }, { chatIds: requestedIds }) => {
      for (const id of deleted) deleteChatDraft(id);
      toastKept(kept);
      const undeleted = requestedIds.length - deleted.length;
      if (undeleted > 0) toastUndeleted(undeleted, "Try deleting again.");
    },
    onError: (error, { chatIds: requestedIds }) => toastUndeleted(requestedIds.length, error.message),
  });

  const removeAll = async (discard: ReadonlyArray<string>) => {
    const removesOpen =
      openId && (chatIds.includes(openId) || (draftIds.includes(openId) && isDraftChat(openId)));
    if (projectId && removesOpen) {
      await navigate(newChatLink(projectId));
    }
    for (const id of draftIds) discardDraft(id);
    if (chatIds.length > 0) remove.mutate({ chatIds, discard });
  };
  const { notice, actions } = useCopyDeletion(chatIds, removeAll);
  const runningNotice = useRunningNotice(chatIds);

  return (
    <ConfirmDialog
      open={chatIds.length + draftIds.length > 0}
      onOpenChange={onClose}
      action={actionOf(chatIds.length, draftIds.length)}
      subject={title ?? formatChats(chatIds.length, draftIds.length)}
      shortenSubject
      message={`This can’t be undone.${runningNotice}${notice}`}
      icon={TrashIcon}
      {...actions}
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
