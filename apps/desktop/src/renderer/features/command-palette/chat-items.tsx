import { Message01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { ChatSummary, Project } from "@starlight/client";
import type { CommandItem } from "@starlight/ui";
import { useNavigate, useParams } from "@tanstack/react-router";
import { ChatGlyph } from "#renderer/features/agent/chat-list/chat-glyph.tsx";
import { compareUrgency, needsAttention } from "#renderer/features/agent/chat-status.ts";
import { byRecentlyOpened } from "#renderer/features/agent/recent-chats.ts";
import { STATUS_NOTICES } from "#renderer/features/agent/status-looks.ts";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";
import { useHeldChats } from "./use-held-chats.ts";

interface ChatItems {
  readonly all: ReadonlyArray<CommandItem>;
  readonly needsYou: ReadonlyArray<CommandItem>;
  readonly recent: ReadonlyArray<CommandItem>;
}

export const useChatItems = (projects: ReadonlyArray<Project>): ChatItems => {
  const navigate = useNavigate();
  const { chatId: openId } = useParams({ strict: false });
  const { latest, held } = useHeldChats();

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
  const items = new Map(latest.map((chat) => [chat.id, itemOf(chat)]));
  const itemsOf = (chats: ReadonlyArray<ChatSummary>) => chats.flatMap(({ id }) => items.get(id) ?? []);

  const chats = byRecentlyOpened(held);
  const others = chats.filter(({ id }) => id !== openId);
  return {
    all: itemsOf(chats),
    needsYou: itemsOf(
      others
        .filter(({ status }) => needsAttention(status))
        .toSorted((a, b) => compareUrgency(a.status, b.status) || b.updatedAt - a.updatedAt),
    ),
    recent: itemsOf(others.filter(({ status }) => !needsAttention(status))),
  };
};
