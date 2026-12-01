import { isYourTurn, YOUR_TURN } from "#renderer/features/agent/chat-status.ts";
import type { ChatListItem } from "./chat-items.ts";

const TITLES = ["Drafts", YOUR_TURN, "Working", "Done"] as const;

const titleOf = ({ kind, status }: ChatListItem): (typeof TITLES)[number] => {
  if (kind === "draft") return "Drafts";
  if (isYourTurn(status)) return YOUR_TURN;
  return status === "replying" ? "Working" : "Done";
};

export const groupChats = (items: ReadonlyArray<ChatListItem>) => {
  const groups = Map.groupBy(items, titleOf);
  return TITLES.flatMap((title) => {
    const members = groups.get(title);
    return members ? [{ title, members, count: title === "Done" ? undefined : members.length }] : [];
  });
};
