import { needsAttention } from "#renderer/features/agent/chat-status.ts";
import type { ChatListItem } from "./chat-items.ts";

const TITLES = ["Drafts", "Needs You", "Working", "Recent"] as const;

const titleOf = ({ kind, status }: ChatListItem): (typeof TITLES)[number] => {
  if (kind === "draft") return "Drafts";
  if (needsAttention(status)) return "Needs You";
  return status === "replying" ? "Working" : "Recent";
};

export const groupChats = (items: ReadonlyArray<ChatListItem>) => {
  const groups = Map.groupBy(items, titleOf);
  return TITLES.flatMap((title) => {
    const members = groups.get(title);
    return members ? [{ title, members, count: title === "Recent" ? undefined : members.length }] : [];
  });
};
