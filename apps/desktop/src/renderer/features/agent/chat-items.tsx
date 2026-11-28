import type { Chat } from "@starlight/client";
import { useDraftChats } from "./chat-drafts.ts";
import { ChatItem } from "./chat-item.tsx";
import { DraftChatItem } from "./draft-chat-item.tsx";

export const useChatItems = (chats: ReadonlyArray<Chat>, projectId: string | null) =>
  [
    ...chats.map((chat) => ({ at: chat.updatedAt, item: <ChatItem key={chat.id} chat={chat} /> })),
    ...useDraftChats(projectId).map((draft) => ({
      at: draft.createdAt,
      item: <DraftChatItem key={draft.id} draft={draft} />,
    })),
  ].toSorted((a, b) => b.at - a.at);
