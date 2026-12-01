import { InboxUnreadIcon, TickDouble02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { isMidReply } from "@starlight/client";
import { Menu, useSteady } from "@starlight/ui";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useParams } from "@tanstack/react-router";
import { useStarlight } from "#renderer/lib/context.ts";
import { keepUnread } from "./read-state.ts";

interface MarkUnreadProps {
  readonly chatId: string;
  readonly onMark: (() => void) | undefined;
}

export const MarkUnreadMenuItem = ({ chatId, onMark }: MarkUnreadProps) => {
  const { queries, mutations } = useStarlight();
  const { mutate: markUnread } = useMutation({
    ...mutations.markChatUnread(),
    meta: { failure: "Couldn’t mark as unread" },
  });
  const open = useParams({ strict: false, select: (params) => params.chatId === chatId });
  const { data } = useSuspenseQuery({
    ...queries.chats(),
    select: (chats) =>
      chats.find(({ id, status, unread }) => id === chatId && !unread && !isMidReply(status))?.updatedAt ??
      null,
  });
  const updatedAt = useSteady(data);

  return updatedAt === null ? null : (
    <Menu.Item
      icon={InboxUnreadIcon}
      onClick={() => {
        if (open) keepUnread({ chatId, updatedAt });
        onMark?.();
        markUnread(chatId);
      }}
    >
      Mark as Unread
    </Menu.Item>
  );
};

interface MarkAllReadProps {
  readonly chatIds: ReadonlyArray<string>;
  readonly onMark: (chatIds: ReadonlyArray<string>) => void;
}

export const MarkAllReadMenuItem = ({ chatIds, onMark }: MarkAllReadProps) => {
  const { mutations } = useStarlight();
  const { mutate: markRead } = useMutation({
    ...mutations.markChatsRead(),
    meta: { failure: "Couldn’t mark as read" },
  });
  return (
    <Menu.Item
      icon={TickDouble02Icon}
      disabled={chatIds.length === 0}
      onClick={() => {
        onMark(chatIds);
        markRead(chatIds);
      }}
    >
      Mark All as Read
    </Menu.Item>
  );
};
