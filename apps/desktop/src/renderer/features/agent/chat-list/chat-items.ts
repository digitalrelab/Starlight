import type { ChatSummary } from "@starlight/client";
import { useParams, useSearch } from "@tanstack/react-router";
import type { DraftChat } from "#renderer/features/agent/chat-drafts.ts";

interface ItemBase {
  readonly id: string;
  readonly projectId: string | null;
  readonly at: number;
}

export type ChatListItem = ItemBase &
  (
    | { readonly kind: "chat"; readonly chat: ChatSummary }
    | { readonly kind: "draft"; readonly draft: DraftChat }
  );

export const toChatItems = (
  chats: ReadonlyArray<ChatSummary>,
  drafts: ReadonlyArray<DraftChat>,
): ReadonlyArray<ChatListItem> => [
  ...chats.map((chat) => ({
    kind: "chat" as const,
    id: chat.id,
    projectId: chat.projectId,
    at: chat.updatedAt,
    chat,
  })),
  ...drafts.map((draft) => ({
    kind: "draft" as const,
    id: draft.id,
    projectId: draft.projectId,
    at: draft.createdAt,
    draft,
  })),
];

export const useOpenChatItemId = () => {
  const { chatId } = useParams({ strict: false });
  const draft = useSearch({ strict: false, select: (search) => search.draft });
  return chatId ?? draft;
};
