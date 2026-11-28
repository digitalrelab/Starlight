import type { ChatSummary } from "@starlight/client";
import { useParams, useSearch } from "@tanstack/react-router";
import { type DraftChat, useDraftChats } from "#renderer/features/agent/chat-drafts.ts";

export type ChatListItem =
  | { readonly kind: "chat"; readonly id: string; readonly at: number; readonly chat: ChatSummary }
  | { readonly kind: "draft"; readonly id: string; readonly at: number; readonly draft: DraftChat };

export const byRecent = (a: ChatListItem, b: ChatListItem) => b.at - a.at;

export const useChatItems = (
  chats: ReadonlyArray<ChatSummary>,
  projectId: string | null,
): ReadonlyArray<ChatListItem> =>
  [
    ...chats.map((chat) => ({ kind: "chat" as const, id: chat.id, at: chat.updatedAt, chat })),
    ...useDraftChats(projectId).map((draft) => ({
      kind: "draft" as const,
      id: draft.id,
      at: draft.createdAt,
      draft,
    })),
  ].toSorted(byRecent);

export const useOpenChatItemId = () => {
  const { chatId } = useParams({ strict: false });
  const draft = useSearch({ strict: false, select: (search) => search.draft });
  return chatId ?? draft;
};
