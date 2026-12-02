import { NEEDS_YOU, needsAttention } from "#renderer/features/agent/chat-status.ts";
import type { ChatListItem } from "./chat-items.ts";

const EVERYTHING_ELSE = "Everything Else";

const TITLES = ["Drafts", NEEDS_YOU, "Working", EVERYTHING_ELSE] as const;

const titleOf = (item: ChatListItem): (typeof TITLES)[number] => {
  if (item.kind === "draft") return "Drafts";
  if (needsAttention(item)) return NEEDS_YOU;
  return item.status === "replying" ? "Working" : EVERYTHING_ELSE;
};

/** With nothing above to set them apart from, the remaining chats need no heading. */
export const groupChats = (items: ReadonlyArray<ChatListItem>, { alone }: { readonly alone: boolean }) => {
  const groups = Map.groupBy(items, titleOf);
  const headed = !alone || groups.size > 1 || !groups.has(EVERYTHING_ELSE);
  return TITLES.flatMap((title) => {
    const members = groups.get(title);
    if (!members) return [];
    const count = title === EVERYTHING_ELSE ? undefined : members.length;
    return [{ title, members, count, headed }];
  });
};
