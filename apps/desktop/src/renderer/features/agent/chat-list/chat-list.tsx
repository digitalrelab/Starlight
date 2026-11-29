import { CheckmarkCircle02Icon, Delete02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { ChatSummary } from "@starlight/client";
import { isEditable, Menu, NavHeading } from "@starlight/ui";
import { useRouter } from "@tanstack/react-router";
import { type KeyboardEvent, memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { DraftChat } from "#renderer/features/agent/chat-drafts.ts";
import { formatAge, MINUTE_MS } from "#renderer/lib/format.ts";
import { isDeleteKey } from "#renderer/lib/list-keys.ts";
import { createSelection, onSelectionKey } from "#renderer/lib/selection.ts";
import { glideId, useGlide } from "#renderer/lib/use-glide.ts";
import { useLatest } from "#renderer/lib/use-latest.ts";
import { useNow } from "#renderer/lib/use-now.ts";
import { ChatItem } from "./chat-item.tsx";
import { type ChatListItem, useOpenChatItemId } from "./chat-items.ts";
import { useConfirmDeleteChats } from "./delete-chats.tsx";
import { DraftChatItem } from "./draft-chat-item.tsx";
import { type RowActions, type RowSelectionOptions, useRowSelection } from "./row-selection.tsx";
import { type SectionOf, useHeldSections } from "./use-held-sections.ts";

interface ChatRowProps extends RowSelectionOptions {
  readonly chat: ChatSummary;
  readonly age: string;
  readonly projectName: string | undefined;
}

const ChatRow = memo(({ chat, age, projectName, ...options }: ChatRowProps) => (
  <ChatItem
    chat={chat}
    age={age}
    projectName={projectName}
    rowSelection={useRowSelection(chat.id, options)}
  />
));

interface DraftRowProps extends RowSelectionOptions {
  readonly draft: DraftChat;
  readonly projectName: string | undefined;
}

const DraftRow = memo(({ draft, projectName, ...options }: DraftRowProps) => (
  <DraftChatItem draft={draft} projectName={projectName} rowSelection={useRowSelection(draft.id, options)} />
));

const useStableActions = (actions: RowActions): RowActions => {
  const latest = useLatest(actions);
  const [stable] = useState<RowActions>(() => ({
    select: (...args) => latest().select(...args),
    deleteSelected: () => latest().deleteSelected(),
  }));
  return stable;
};

const isFavorite = (item: ChatListItem) => item.kind === "chat" && item.chat.favorite;

interface Props {
  readonly items: ReadonlyArray<ChatListItem>;
  readonly sectionOf: SectionOf;
  readonly firstSection?: string;
  readonly projectNameOf?: (projectId: string | null) => string;
}

export const ChatList = ({ items: latest, sectionOf, firstSection, projectNameOf }: Props) => {
  const [selection] = useState(createSelection);
  const held = useHeldSections(latest, sectionOf, selection);
  const isFirst = (title: string) => Number(title === firstSection);
  const sections = held.sections.toSorted(([a], [b]) => isFirst(b) - isFirst(a));
  const items = sections.flatMap(([, rows]) => rows);
  const now = useNow(MINUTE_MS);
  const list = useRef<HTMLDivElement>(null);
  useGlide(list);
  const confirmDeleteChats = useConfirmDeleteChats();
  const openId = useOpenChatItemId();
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
    confirmDeleteChats({
      chats: idsOf("chat"),
      drafts: idsOf("draft"),
      favorites: targets.filter(isFavorite).length,
    });
  };

  const menuFor = (title: string, rows: ReadonlyArray<ChatListItem>) => {
    const targets = rows.filter((item) => !isFavorite(item));
    if (targets.length === 0) return undefined;
    return {
      label: `${title} actions`,
      items: (
        <>
          <Menu.Item
            icon={CheckmarkCircle02Icon}
            onClick={() => selection.replace(targets.map(({ id }) => id))}
          >
            Select All
          </Menu.Item>
          <Menu.Separator />
          <Menu.Item icon={Delete02Icon} onClick={() => confirmDelete(targets)}>
            Delete All
          </Menu.Item>
        </>
      ),
    };
  };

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

  return (
    <div
      ref={list}
      className="relative flex flex-col gap-px empty:hidden"
      onKeyDown={onKeyDown}
      onPointerOver={held.onPointerOver}
    >
      {sections.flatMap(([title, rows]) => [
        <NavHeading
          key={`heading:${title}`}
          title={title}
          className="not-first:mt-3.75"
          menu={menuFor(title, rows)}
        />,
        ...rows.map((item) => (
          <div key={item.id} {...glideId(item.id)}>
            {item.kind === "chat" ? (
              <ChatRow
                chat={item.chat}
                age={formatAge(now - item.chat.updatedAt)}
                projectName={projectNameOf?.(item.projectId)}
                selection={selection}
                actions={actions}
                open={item.id === openId}
              />
            ) : (
              <DraftRow
                draft={item.draft}
                projectName={projectNameOf?.(item.projectId)}
                selection={selection}
                actions={actions}
                open={item.id === openId}
              />
            )}
          </div>
        )),
      ])}
    </div>
  );
};
