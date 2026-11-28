import { CheckmarkCircle02Icon, Delete02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { isEditable, Menu, NavSection } from "@starlight/ui";
import { useRouter } from "@tanstack/react-router";
import { type KeyboardEvent, useEffect, useLayoutEffect, useState } from "react";
import { isDeleteKey } from "#renderer/lib/list-keys.ts";
import { createSelection, onSelectionKey } from "#renderer/lib/selection.ts";
import { ChatItem } from "./chat-item.tsx";
import { type ChatListItem, useOpenChatItemId } from "./chat-items.ts";
import { useConfirmDeleteChats } from "./delete-chats.tsx";
import { DraftChatItem } from "./draft-chat-item.tsx";
import { type RowSelectionOptions, useRowSelection } from "./row-selection.tsx";

interface RowProps extends Omit<RowSelectionOptions, "id"> {
  readonly item: ChatListItem;
}

const Row = ({ item, ...options }: RowProps) => {
  const rowSelection = useRowSelection({ ...options, id: item.id });
  return item.kind === "chat" ? (
    <ChatItem chat={item.chat} rowSelection={rowSelection} />
  ) : (
    <DraftChatItem draft={item.draft} rowSelection={rowSelection} />
  );
};

interface Props {
  readonly projectId: string | null;
  readonly items: ReadonlyArray<ChatListItem>;
  readonly titleOf: (item: ChatListItem) => string;
}

export const ChatList = ({ projectId, items, titleOf }: Props) => {
  const [selection] = useState(createSelection);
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
    confirmDeleteChats({ projectId, chats: idsOf("chat"), drafts: idsOf("draft") });
  };
  const confirmDeleteSelected = () => confirmDelete(items.filter(({ id }) => selection.has(id)));

  const onKeyDown = (event: KeyboardEvent) => {
    const { currentTarget, target } = event;
    if (!(target instanceof Node) || !currentTarget.contains(target) || isEditable(target)) return;
    if (onSelectionKey(event, selection)) return;
    if (!isDeleteKey(event) || selection.selectedCount() === 0) return;
    event.preventDefault();
    confirmDeleteSelected();
  };

  const sections = [...Map.groupBy(items.entries(), ([, item]) => titleOf(item))];

  return (
    <div className="contents" onKeyDown={onKeyDown}>
      {sections.map(([title, rows]) => (
        <NavSection
          key={title}
          title={title}
          menu={{
            label: `${title} actions`,
            items: (
              <>
                <Menu.Item
                  icon={CheckmarkCircle02Icon}
                  onClick={() => selection.replace(rows.map(([, { id }]) => id))}
                >
                  Select All
                </Menu.Item>
                <Menu.Separator />
                <Menu.Item icon={Delete02Icon} onClick={() => confirmDelete(rows.map(([, item]) => item))}>
                  Delete All
                </Menu.Item>
              </>
            ),
          }}
        >
          {rows.map(([index, item]) => (
            <Row
              key={item.id}
              item={item}
              index={index}
              openId={openId}
              selection={selection}
              onDelete={confirmDeleteSelected}
            />
          ))}
        </NavSection>
      ))}
    </div>
  );
};
