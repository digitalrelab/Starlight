import type { ChatSummary } from "@starlight/client";
import { CheckSquareIcon, DoubleCheckIcon, TrashIcon } from "@starlight/icons";
import { isEditable, Menu, NavHeading } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { type KeyboardEvent, memo, useEffect, useLayoutEffect, useState } from "react";
import type { DraftChat } from "#renderer/features/agent/chat-drafts.ts";
import { NEEDS_YOU } from "#renderer/features/agent/chat-status.ts";
import { useConfirmDeleteChats } from "#renderer/features/agent/delete-chats.tsx";
import { useOpenChatOrDraftId } from "#renderer/features/agent/use-open-chat-or-draft-id.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatAge, MINUTE_MS } from "#renderer/lib/format.ts";
import { isDeleteKey } from "#renderer/lib/list-keys.ts";
import { createSelection, onSelectionKey } from "#renderer/lib/selection.ts";
import { useLatest } from "#renderer/lib/use-latest.ts";
import { useNow } from "#renderer/lib/use-now.ts";
import { ChatItem } from "./chat-item.tsx";
import { DRAFTS, groupChats } from "./chat-groups.ts";
import type { ChatListItem } from "./chat-items.ts";
import { DraftChatItem } from "./draft-chat-item.tsx";
import { type RowActions, type RowSelectionOptions, useRowSelection } from "./row-selection.tsx";
import { useDraftedChats } from "./use-drafted-chats.ts";
import { useHeldOrder } from "./use-held-order.ts";
import { useKeptInNeedsYou } from "./use-kept-in-needs-you.ts";
import { VisibleRows } from "./visible-rows.tsx";

const ROW_HEIGHT = 32;
const DETAILED_ROW_HEIGHT = 48;
const HEADING_HEIGHT = 28;
const GROUP_GAP = 8;

interface ChatRowProps extends RowSelectionOptions {
  readonly chat: ChatSummary;
  readonly age: string;
  readonly detailed: boolean;
}

const ChatRow = memo(({ chat, age, detailed, ...options }: ChatRowProps) => (
  <ChatItem chat={chat} age={age} detailed={detailed} rowSelection={useRowSelection(chat.id, options)} />
));

interface DraftRowProps extends RowSelectionOptions {
  readonly draft: DraftChat;
  readonly detailed: boolean;
}

const DraftRow = memo(({ draft, detailed, ...options }: DraftRowProps) => (
  <DraftChatItem draft={draft} detailed={detailed} rowSelection={useRowSelection(draft.id, options)} />
));

const isUnreadChat = (item: ChatListItem) => item.kind === "chat" && item.chat.unread;

const useStableActions = (actions: RowActions): RowActions => {
  const latest = useLatest(actions);
  const [stable] = useState<RowActions>(() => ({
    select: (...args) => latest().select(...args),
    deleteSelected: () => latest().deleteSelected(),
  }));
  return stable;
};

interface Props {
  readonly viewport: HTMLElement | null;
  readonly items: ReadonlyArray<ChatListItem>;
  readonly detailed: boolean;
  readonly belowFavorites: boolean;
}

export const ChatList = ({ viewport, items: latest, detailed, belowFavorites }: Props) => {
  const [selection] = useState(createSelection);
  const now = useNow(MINUTE_MS);
  const confirmDeleteChats = useConfirmDeleteChats();
  const { mutations } = useStarlight();
  const { mutate: markRead } = useMutation({
    ...mutations.markChatsRead(),
    meta: { failure: "Couldn’t mark as read" },
  });
  const openId = useOpenChatOrDraftId();
  const { items, holdAsRead, onPointerOver } = useHeldOrder(
    useKeptInNeedsYou(useDraftedChats(latest, openId), openId),
    selection,
  );
  const { groups, headed } = groupChats(items, { belowFavorites });
  const ids = groups.flatMap(({ members }) => members.map(({ id }) => id));
  useLayoutEffect(() => selection.setItems(ids), [selection, ids]);

  const router = useRouter();
  useEffect(
    () =>
      router.subscribe("onBeforeNavigate", ({ hrefChanged }) => {
        if (hrefChanged) selection.clear();
      }),
    [router, selection],
  );

  const confirmDelete = (targets: ReadonlyArray<ChatListItem>) => {
    const idsOf = (kind: ChatListItem["kind"]) =>
      targets.filter((item) => item.kind === kind).map(({ id }) => id);
    confirmDeleteChats({ chatIds: idsOf("chat"), draftIds: idsOf("draft") });
  };

  const confirmDiscard = (targets: ReadonlyArray<ChatListItem>) =>
    confirmDeleteChats({ chatIds: [], draftIds: targets.map(({ id }) => id) });

  const markAllRead = (targets: ReadonlyArray<ChatListItem>) => {
    const unreadIds = targets.filter(isUnreadChat).map(({ id }) => id);
    holdAsRead(unreadIds);
    markRead(unreadIds);
  };

  const menuFor = (title: string, targets: ReadonlyArray<ChatListItem>) => ({
    label: `${title} actions`,
    items: (
      <>
        {title === NEEDS_YOU ? (
          <>
            <Menu.Item
              icon={DoubleCheckIcon}
              disabled={!targets.some(isUnreadChat)}
              onClick={() => markAllRead(targets)}
            >
              Mark All as Read
            </Menu.Item>
            <Menu.Separator />
          </>
        ) : null}
        <Menu.Item icon={CheckSquareIcon} onClick={() => selection.selectAll(targets.map(({ id }) => id))}>
          Select All
        </Menu.Item>
        <Menu.Separator />
        {title === DRAFTS ? (
          <Menu.Item icon={TrashIcon} onClick={() => confirmDiscard(targets)}>
            Discard All
          </Menu.Item>
        ) : (
          <Menu.Item icon={TrashIcon} onClick={() => confirmDelete(targets)}>
            Delete All
          </Menu.Item>
        )}
      </>
    ),
  });

  const actions = useStableActions({
    select: (id, modifiers) => {
      const joining = openId === id ? undefined : openId;
      if (joining !== undefined && selection.selectedCount() === 0) selection.follow(joining);
      selection.select(ids.indexOf(id), modifiers);
      if (joining !== undefined && selection.selectedCount() === 1 && selection.has(joining))
        selection.clear();
    },
    deleteSelected: () => confirmDelete(items.filter(({ id }) => selection.has(id))),
  });

  const onKeyDown = (event: KeyboardEvent) => {
    const { currentTarget, target } = event;
    if (!(target instanceof Node) || !currentTarget.contains(target) || isEditable(target)) return;
    if (onSelectionKey(event, selection)) return;
    if (!isDeleteKey(event) || selection.selectedCount() === 0) return;
    event.preventDefault();
    actions.deleteSelected();
  };

  const rows = groups.flatMap(({ title, members, count }, index) => [
    ...(headed
      ? [
          {
            key: title,
            height: HEADING_HEIGHT,
            spaceAbove: index === 0 ? 0 : GROUP_GAP,
            content: <NavHeading title={title} count={count} menu={menuFor(title, members)} />,
          },
        ]
      : []),
    ...members.map((item) => {
      const options = { selection, actions, open: item.id === openId };
      return {
        key: item.id,
        height: detailed ? DETAILED_ROW_HEIGHT : ROW_HEIGHT,
        content:
          item.kind === "chat" ? (
            <ChatRow
              chat={item.chat}
              age={formatAge(now - item.chat.updatedAt)}
              detailed={detailed}
              {...options}
            />
          ) : (
            <DraftRow draft={item.draft} detailed={detailed} {...options} />
          ),
      };
    }),
  ]);

  return items.length > 0 ? (
    <VisibleRows rows={rows} viewport={viewport} onKeyDown={onKeyDown} onPointerOver={onPointerOver} />
  ) : null;
};
