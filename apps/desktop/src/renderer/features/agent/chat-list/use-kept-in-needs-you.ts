import { isMidReply } from "@starlight/client";
import { useState } from "react";
import type { ChatListItem } from "./chat-items.ts";

const keptFor = (open: ChatListItem | undefined, keptId: string | undefined) => {
  if (!open || isMidReply(open.status)) return undefined;
  return open.unread || open.id === keptId ? open.id : undefined;
};

export const useKeptInNeedsYou = (
  items: ReadonlyArray<ChatListItem>,
  openId: string | undefined,
): ReadonlyArray<ChatListItem> => {
  const [keptId, setKeptId] = useState<string>();
  const next = keptFor(
    items.find(({ id }) => id === openId),
    keptId,
  );
  if (next !== keptId) setKeptId(next);
  return next === undefined
    ? items
    : items.map((item) => (item.id === next ? { ...item, unread: true } : item));
};
