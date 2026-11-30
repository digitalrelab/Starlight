import { CheckmarkCircle02Icon, Delete02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { ChatPullRequest, ChatSummary, PullRequest } from "@starlight/client";
import { isEditable, Menu, NavHeading } from "@starlight/ui";
import { useRouter } from "@tanstack/react-router";
import { type KeyboardEvent, memo, useEffect, useLayoutEffect, useState } from "react";
import type { DraftChat } from "#renderer/features/agent/chat-drafts.ts";
import { useConfirmDeleteChats } from "#renderer/features/agent/delete-chats.tsx";
import { useOpenChatOrDraftId } from "#renderer/features/agent/use-open-chat-or-draft-id.ts";
import { mostUrgentOf, pullRequestsOf } from "#renderer/features/pull-requests/chat-pull-requests.ts";
import { formatAge, MINUTE_MS } from "#renderer/lib/format.ts";
import { isDeleteKey } from "#renderer/lib/list-keys.ts";
import { createSelection, onSelectionKey } from "#renderer/lib/selection.ts";
import { useLatest } from "#renderer/lib/use-latest.ts";
import { useNow } from "#renderer/lib/use-now.ts";
import { ChatItem } from "./chat-item.tsx";
import { groupChats } from "./chat-groups.ts";
import type { ChatListItem } from "./chat-items.ts";
import { DraftChatItem } from "./draft-chat-item.tsx";
import { type RowActions, type RowSelectionOptions, useRowSelection } from "./row-selection.tsx";
import { useHeldOrder } from "./use-held-order.ts";
import { useKeptStatus } from "./use-kept-status.ts";
import { VisibleRows } from "./visible-rows.tsx";

const ROW_HEIGHT = 32;
const DETAILED_ROW_HEIGHT = 48;
const HEADING_HEIGHT = 28;
const GROUP_GAP = 8;

interface ChatRowProps extends RowSelectionOptions {
  readonly chat: ChatSummary;
  readonly age: string;
  readonly repositoryName: string | undefined;
  readonly pullRequest: PullRequest | undefined;
}

const ChatRow = memo(({ chat, age, repositoryName, pullRequest, ...options }: ChatRowProps) => (
  <ChatItem
    chat={chat}
    age={age}
    repositoryName={repositoryName}
    pullRequest={pullRequest}
    rowSelection={useRowSelection(chat.id, options)}
  />
));

interface DraftRowProps extends RowSelectionOptions {
  readonly draft: DraftChat;
  readonly detailed: boolean;
}

const DraftRow = memo(({ draft, detailed, ...options }: DraftRowProps) => (
  <DraftChatItem draft={draft} detailed={detailed} rowSelection={useRowSelection(draft.id, options)} />
));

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
  readonly repositoryName: string | undefined;
  readonly pullRequests: ReadonlyArray<ChatPullRequest>;
}

export const ChatList = ({ viewport, items: latest, repositoryName, pullRequests }: Props) => {
  const detailed = repositoryName !== undefined;
  const [selection] = useState(createSelection);
  const now = useNow(MINUTE_MS);
  const confirmDeleteChats = useConfirmDeleteChats();
  const openId = useOpenChatOrDraftId();
  const { items, onPointerOver } = useHeldOrder(useKeptStatus(latest, openId), selection);
  const ids = items.map(({ id }) => id);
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

  const menuFor = (title: string, targets: ReadonlyArray<ChatListItem>) => ({
    label: `${title} actions`,
    items: (
      <>
        <Menu.Item
          icon={CheckmarkCircle02Icon}
          onClick={() => selection.selectAll(targets.map(({ id }) => id))}
        >
          Select All
        </Menu.Item>
        <Menu.Separator />
        <Menu.Item icon={Delete02Icon} onClick={() => confirmDelete(targets)}>
          Delete All
        </Menu.Item>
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

  const rows = groupChats(items).flatMap((group, index) => [
    {
      key: `group:${group.id}`,
      height: index === 0 ? HEADING_HEIGHT : HEADING_HEIGHT + GROUP_GAP,
      content: (
        <NavHeading
          title={group.title}
          count={group.counted ? group.items.length : undefined}
          menu={menuFor(group.title, group.items)}
        />
      ),
    },
    ...group.items.map((item) => {
      const options = { selection, actions, open: item.id === openId };
      return {
        key: item.id,
        height: detailed ? DETAILED_ROW_HEIGHT : ROW_HEIGHT,
        content:
          item.kind === "chat" ? (
            <ChatRow
              chat={item.chat}
              age={formatAge(now - item.chat.updatedAt)}
              repositoryName={repositoryName}
              pullRequest={mostUrgentOf(pullRequestsOf(item.chat, pullRequests))}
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
