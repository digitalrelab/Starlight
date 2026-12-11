import type { ChatSummary, Project } from "@starlight/client";
import { MessageIcon } from "@starlight/icons";
import type { CommandGroup, CommandItem } from "@starlight/ui";
import { useParams } from "@tanstack/react-router";
import { ChatGlyph } from "#renderer/features/agent/chat-list/chat-glyph.tsx";
import {
  activeStatus,
  NEEDS_YOU,
  needsAttention,
  waitingFirst,
} from "#renderer/features/agent/chat-status.ts";
import { byRecentlyOpened } from "#renderer/features/agent/recent-chats.ts";
import { STATUS_NOTICES } from "#renderer/features/agent/status-looks.ts";
import type { HeldChats } from "#renderer/features/agent/use-held-chats.ts";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";
import { useCollapsed } from "./use-collapsed.tsx";
import { useLinkActions } from "./use-link-actions.ts";

const CHAT_ROWS = 5;
const MIN_RECENT_ROWS = 2;

interface ChatItems {
  readonly items: ReadonlyArray<CommandItem>;
  readonly overview: ReadonlyArray<CommandGroup>;
}

export const useChatItems = (
  projects: ReadonlyArray<Project>,
  { latest, held }: HeldChats,
  within: string | null,
): ChatItems => {
  const linkActions = useLinkActions();
  const { chatId: openId } = useParams({ strict: false });

  const projectNames = new Map(projects.map(({ id, name }) => [id, name]));
  const itemOf = (chat: ChatSummary): CommandItem => {
    const status = activeStatus(chat);
    const notice = status && STATUS_NOTICES[status];
    return {
      key: chat.id,
      label: chat.title,
      detail: chat.projectId === within ? undefined : projectNames.get(chat.projectId),
      notice: notice && (
        <span aria-hidden className={notice.color}>
          {notice.label}
        </span>
      ),
      emphasized: needsAttention(chat),
      leading: <ChatGlyph status={status} drafted={false} idleIcon={MessageIcon} />,
      ...linkActions(chatLink(chat)),
    };
  };
  const itemsById = new Map(latest.map((chat) => [chat.id, itemOf(chat)]));
  const itemsOf = (chats: ReadonlyArray<ChatSummary>) => chats.flatMap(({ id }) => itemsById.get(id) ?? []);

  const inScope = ({ projectId }: ChatSummary) => within === null || projectId === within;
  const chats = byRecentlyOpened(held);
  const others = chats.filter(({ id }) => id !== openId);
  const needsYou = itemsOf(
    others
      .filter(needsAttention)
      .toSorted((a, b) => waitingFirst(a.status, b.status) || b.updatedAt - a.updatedAt),
  );
  const collapsedNeedsYou = useCollapsed("needs-you", needsYou, CHAT_ROWS);
  const recent = itemsOf(others.filter((chat) => inScope(chat) && !needsAttention(chat)));
  return {
    items: itemsOf(chats.filter(inScope)),
    overview: [
      { label: NEEDS_YOU, items: collapsedNeedsYou },
      { label: "Recent", items: recent.slice(0, Math.max(MIN_RECENT_ROWS, CHAT_ROWS - needsYou.length)) },
    ],
  };
};
