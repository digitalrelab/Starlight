import { ArrowDown01Icon, Message01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { ChatSummary, Project } from "@starlight/client";
import { type CommandGroup, type CommandItem, Icon } from "@starlight/ui";
import { useNavigate, useParams } from "@tanstack/react-router";
import { useState } from "react";
import { ChatGlyph } from "#renderer/features/agent/chat-list/chat-glyph.tsx";
import { compareUrgency, needsAttention } from "#renderer/features/agent/chat-status.ts";
import { byRecentlyOpened } from "#renderer/features/agent/recent-chats.ts";
import { STATUS_NOTICES } from "#renderer/features/agent/status-looks.ts";
import type { HeldChats } from "#renderer/features/agent/use-held-chats.ts";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";

const CHAT_ROWS = 5;
const MIN_RECENT_ROWS = 2;

const showMoreItem = (count: number, run: () => void): CommandItem => ({
  key: "show-more",
  label: `Show ${count} more`,
  leading: <Icon icon={ArrowDown01Icon} />,
  staysOpen: true,
  run,
});

interface ChatItems {
  readonly items: ReadonlyArray<CommandItem>;
  readonly overview: ReadonlyArray<CommandGroup>;
}

export const useChatItems = (projects: ReadonlyArray<Project>, { latest, held }: HeldChats): ChatItems => {
  const navigate = useNavigate();
  const { chatId: openId } = useParams({ strict: false });
  const [showsAll, setShowsAll] = useState(false);

  const projectNames = new Map(projects.map(({ id, name }) => [id, name]));
  const itemOf = (chat: ChatSummary): CommandItem => {
    const notice = STATUS_NOTICES[chat.status];
    return {
      key: chat.id,
      label: chat.title,
      detail: projectNames.get(chat.projectId),
      notice: notice && (
        <span aria-hidden className={notice.color}>
          {notice.label}
        </span>
      ),
      emphasized: needsAttention(chat.status),
      leading: <ChatGlyph status={chat.status} drafted={false} idleIcon={Message01Icon} />,
      run: () => navigate(chatLink(chat)),
    };
  };
  const itemsById = new Map(latest.map((chat) => [chat.id, itemOf(chat)]));
  const itemsOf = (chats: ReadonlyArray<ChatSummary>) => chats.flatMap(({ id }) => itemsById.get(id) ?? []);

  const chats = byRecentlyOpened(held);
  const others = chats.filter(({ id }) => id !== openId);
  const needsYou = itemsOf(
    others
      .filter(({ status }) => needsAttention(status))
      .toSorted((a, b) => compareUrgency(a.status, b.status) || b.updatedAt - a.updatedAt),
  );
  const recent = itemsOf(others.filter(({ status }) => !needsAttention(status)));
  const showMore = showMoreItem(needsYou.length - CHAT_ROWS, () => setShowsAll(true));
  const isCollapsed = !showsAll && needsYou.length > CHAT_ROWS + 1;
  return {
    items: itemsOf(chats),
    overview: [
      { label: "Needs You", items: isCollapsed ? [...needsYou.slice(0, CHAT_ROWS), showMore] : needsYou },
      { label: "Recent", items: recent.slice(0, Math.max(MIN_RECENT_ROWS, CHAT_ROWS - needsYou.length)) },
    ],
  };
};
