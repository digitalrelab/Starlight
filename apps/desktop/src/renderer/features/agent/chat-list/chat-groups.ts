import type { ChatStatus } from "@starlight/client";
import { needsAttention } from "#renderer/features/agent/chat-status.ts";
import type { ChatListItem } from "./chat-items.ts";

const GROUPS = [
  { title: "Needs You", counted: true, includes: needsAttention },
  { title: "Working", counted: true, includes: (status: ChatStatus) => status === "replying" },
  { title: "Recent", counted: false, includes: (status: ChatStatus) => status === "idle" },
];

export const groupChats = (items: ReadonlyArray<ChatListItem>) =>
  GROUPS.map(({ title, counted, includes }) => {
    const members = items.filter(({ status }) => includes(status));
    return { title, members, count: counted ? members.length : undefined };
  }).filter(({ members }) => members.length > 0);
