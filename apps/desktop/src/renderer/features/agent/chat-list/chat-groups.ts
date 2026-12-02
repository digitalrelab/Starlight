import { NEEDS_YOU, needsAttention } from "#renderer/features/agent/chat-status.ts";
import type { ChatListItem } from "./chat-items.ts";

const EVERYTHING_ELSE = "Everything Else";

const TITLES = ["Drafts", NEEDS_YOU, "Working", EVERYTHING_ELSE] as const;

const titleOf = (item: ChatListItem): (typeof TITLES)[number] => {
  if (item.kind === "draft") return "Drafts";
  if (needsAttention(item)) return NEEDS_YOU;
  return item.status === "replying" ? "Working" : EVERYTHING_ELSE;
};

export const groupChats = (
  items: ReadonlyArray<ChatListItem>,
  { belowFavorites }: { readonly belowFavorites: boolean },
) => {
  const groups = Map.groupBy(items, titleOf);
  return {
    /** A lone catch-all group has nothing to set it apart from. */
    headed: belowFavorites || groups.size > 1 || !groups.has(EVERYTHING_ELSE),
    groups: TITLES.flatMap((title) => {
      const members = groups.get(title);
      return members
        ? [{ title, members, count: title === EVERYTHING_ELSE ? undefined : members.length }]
        : [];
    }),
  };
};
