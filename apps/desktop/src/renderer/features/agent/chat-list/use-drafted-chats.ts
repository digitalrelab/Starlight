import { useDraftEditTimes } from "#renderer/features/agent/chat-drafts.ts";
import type { ChatListItem } from "./chat-items.ts";

export const useDraftedChats = (
  items: ReadonlyArray<ChatListItem>,
  openId: string | undefined,
): ReadonlyArray<ChatListItem> => {
  const editTimes = useDraftEditTimes(items.flatMap(({ id }) => (id === openId ? [] : [id])));
  return items.map((item) => {
    const at = editTimes.get(item.id);
    return at === undefined ? item : { ...item, drafted: true, at: Math.max(item.at, at) };
  });
};
