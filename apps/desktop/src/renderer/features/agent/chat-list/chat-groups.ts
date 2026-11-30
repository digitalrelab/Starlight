import type { ChatStatus } from "@starlight/client";
import { needsAttention } from "#renderer/features/agent/chat-status.ts";
import type { ChatListItem } from "./chat-items.ts";

const GROUPS = [
  { id: "attention", title: "Needs You", counted: true },
  { id: "working", title: "Working", counted: true },
  { id: "recent", title: "Recent", counted: false },
] as const;

const groupOf = (status: ChatStatus): (typeof GROUPS)[number]["id"] => {
  if (needsAttention(status)) return "attention";
  return status === "replying" ? "working" : "recent";
};

export const groupChats = (items: ReadonlyArray<ChatListItem>) =>
  GROUPS.map((group) => ({
    ...group,
    items: items.filter(({ status }) => groupOf(status) === group.id),
  })).filter((group) => group.items.length > 0);
