import { useDraftedIds } from "#renderer/features/agent/chat-drafts.ts";
import type { ChatListItem } from "./chat-items.ts";

export const useDraftedChats = (
  items: ReadonlyArray<ChatListItem>,
  openId: string | undefined,
): ReadonlyArray<ChatListItem> => {
  const drafted = useDraftedIds(
    items.flatMap(({ kind, id }) => (kind === "chat" && id !== openId ? [id] : [])),
  );
  return drafted.size === 0
    ? items
    : items.map((item) => (drafted.has(item.id) ? { ...item, drafted: true } : item));
};
