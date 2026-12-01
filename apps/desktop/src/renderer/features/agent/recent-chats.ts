import type { ChatSummary } from "@starlight/client";
import { defineRecents } from "#renderer/lib/recents.ts";

const recentChats = defineRecents("recent-chats");

export const enterChat = recentChats.touch;

export const byRecentlyOpened = (chats: ReadonlyArray<ChatSummary>) =>
  recentChats.sort(
    chats.toSorted((a, b) => b.updatedAt - a.updatedAt),
    ({ id }) => id,
  );
