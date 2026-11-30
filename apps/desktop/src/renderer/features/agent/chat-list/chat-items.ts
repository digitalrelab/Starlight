import type { ChatSummary } from "@starlight/client";
import type { DraftChat } from "#renderer/features/agent/chat-drafts.ts";

interface ItemBase {
  readonly id: string;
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
    at: chat.updatedAt,
    chat,
  })),
  ...drafts.map((draft) => ({
    kind: "draft" as const,
    id: draft.id,
    at: draft.createdAt,
    draft,
  })),
];
