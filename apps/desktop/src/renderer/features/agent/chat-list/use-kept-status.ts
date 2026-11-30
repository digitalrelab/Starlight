import { useState } from "react";
import { isUnseen } from "#renderer/features/agent/chat-status.ts";
import type { ChatListItem } from "./chat-items.ts";

type Kept = Pick<ChatListItem, "id" | "status">;

const keptFor = (open: ChatListItem | undefined, kept: Kept | undefined): Kept | undefined => {
  if (!open) return undefined;
  if (isUnseen(open.status)) return { id: open.id, status: open.status };
  return open.status === "idle" && kept?.id === open.id ? kept : undefined;
};

export const useKeptStatus = (
  items: ReadonlyArray<ChatListItem>,
  openId: string | undefined,
): ReadonlyArray<ChatListItem> => {
  const [kept, setKept] = useState<Kept>();
  const next = keptFor(
    items.find(({ id }) => id === openId),
    kept,
  );
  if (next?.id !== kept?.id || next?.status !== kept?.status) setKept(next);
  return next ? items.map((item) => (item.id === next.id ? { ...item, status: next.status } : item)) : items;
};
