import { ArrowDown01Icon, Message01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { ChatSummary, Project } from "@starlight/client";
import { type CommandGroup, type CommandItem, Icon } from "@starlight/ui";
import { useNavigate, useParams } from "@tanstack/react-router";
import { useState } from "react";
import { ChatGlyph } from "#renderer/features/agent/chat-list/chat-glyph.tsx";
import {
  activeStatus,
  isYourTurn,
  needsAttention,
  waitingFirst,
  YOUR_TURN,
} from "#renderer/features/agent/chat-status.ts";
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
    const status = activeStatus(chat);
    const notice = status && STATUS_NOTICES[status];
    return {
      key: chat.id,
      label: chat.title,
      detail: projectNames.get(chat.projectId),
      notice: notice && (
        <span aria-hidden className={notice.color}>
          {notice.label}
        </span>
      ),
      emphasized: needsAttention(chat),
      leading: <ChatGlyph status={status} drafted={false} idleIcon={Message01Icon} />,
      run: () => navigate(chatLink(chat)),
    };
  };
  const itemsById = new Map(latest.map((chat) => [chat.id, itemOf(chat)]));
  const itemsOf = (chats: ReadonlyArray<ChatSummary>) => chats.flatMap(({ id }) => itemsById.get(id) ?? []);

  const chats = byRecentlyOpened(held);
  const others = chats.filter(({ id }) => id !== openId && itemsById.has(id));
  const yourTurn = others
    .filter(({ status }) => isYourTurn(status))
    .toSorted((a, b) => waitingFirst(a.status, b.status) || b.updatedAt - a.updatedAt);
  const isCollapsed = !showsAll && yourTurn.length > CHAT_ROWS + 1;
  const shown = new Set(isCollapsed ? yourTurn.slice(0, CHAT_ROWS) : yourTurn);
  const shownItems = itemsOf([...shown]);
  const showMore = showMoreItem(yourTurn.length - CHAT_ROWS, () => setShowsAll(true));
  const recent = others
    .filter((chat) => !shown.has(chat))
    .slice(0, Math.max(MIN_RECENT_ROWS, CHAT_ROWS - yourTurn.length));
  return {
    items: itemsOf(chats),
    overview: [
      { label: YOUR_TURN, items: isCollapsed ? [...shownItems, showMore] : shownItems },
      { label: "Recent", items: itemsOf(recent) },
    ],
  };
};
