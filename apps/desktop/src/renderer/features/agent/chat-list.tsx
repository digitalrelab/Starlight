import type { Chat } from "@starlight/client";
import { type DraftChat, useDraftChats } from "./chat-drafts.ts";
import { ChatItem } from "./chat-item.tsx";
import { DraftChatItem } from "./draft-chat-item.tsx";

type Listed =
  | { readonly at: number; readonly chat: Chat }
  | { readonly at: number; readonly draft: DraftChat };

export const useChatList = (chats: ReadonlyArray<Chat>, projectId: string | null) =>
  [
    ...chats.map((chat): Listed => ({ at: chat.updatedAt, chat })),
    ...useDraftChats(projectId).map((draft): Listed => ({ at: draft.createdAt, draft })),
  ].toSorted((a, b) => b.at - a.at);

export const ListedChat = ({ listed }: { readonly listed: Listed }) =>
  "chat" in listed ? <ChatItem chat={listed.chat} /> : <DraftChatItem draft={listed.draft} />;

export const listedKey = (listed: Listed) => ("chat" in listed ? listed.chat.id : listed.draft.id);
