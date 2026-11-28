import { CheckmarkCircle02Icon, Delete02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Menu, NavSection } from "@starlight/ui";
import { type KeyboardEvent, useLayoutEffect, useState } from "react";
import { createSelection, isDeleteKey, onSelectionKey } from "#renderer/lib/selection.ts";
import { ChatItem } from "./chat-item.tsx";
import { type ChatListItem, useOpenChatItemId } from "./chat-items.ts";
import { SelectionActions, useRowSelection } from "./chat-selection.tsx";
import { DeleteChatsDialog, NOT_DELETING } from "./delete-chats-dialog.tsx";
import { DraftChatItem } from "./draft-chat-item.tsx";

type RowProps = Omit<Parameters<typeof useRowSelection>[0], "id"> & { readonly item: ChatListItem };

const Row = ({ item, ...props }: RowProps) => {
  const selection = useRowSelection({ ...props, id: item.id });
  return item.kind === "chat" ? (
    <ChatItem chat={item.chat} selection={selection} />
  ) : (
    <DraftChatItem draft={item.draft} selection={selection} />
  );
};

interface Props {
  readonly projectId: string | null;
  readonly items: ReadonlyArray<ChatListItem>;
  readonly titleOf: (item: ChatListItem) => string;
}

export const ChatList = ({ projectId, items, titleOf }: Props) => {
  const [selection] = useState(createSelection);
  const [deleting, setDeleting] = useState(NOT_DELETING);
  const openId = useOpenChatItemId();
  const ids = items.map(({ id }) => id);
  const openIndex = openId === undefined ? -1 : ids.indexOf(openId);
  useLayoutEffect(() => selection.setItems(ids), [selection, ids]);

  const confirmDelete = (targets: ReadonlyArray<ChatListItem>) => {
    if (targets.length === 0) return;
    const idsOf = (kind: ChatListItem["kind"]) =>
      targets.filter((item) => item.kind === kind).map(({ id }) => id);
    setDeleting({ open: true, chats: idsOf("chat"), drafts: idsOf("draft") });
  };
  const deleteSelected = () => confirmDelete(items.filter(({ id }) => selection.has(id)));

  const onKeyDown = (event: KeyboardEvent) => {
    const { currentTarget, target } = event;
    if (!(target instanceof Element) || !currentTarget.contains(target) || target.closest("input")) return;
    if (onSelectionKey(event, selection)) return;
    if (!isDeleteKey(event) || selection.selectedCount() === 0) return;
    event.preventDefault();
    deleteSelected();
  };

  const sections = [...Map.groupBy(items.entries(), ([, item]) => titleOf(item))];

  return (
    <>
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
                    onClick={() => {
                      const [first] = rows[0] ?? [-1];
                      selection.select(first, { toggle: false, extend: false });
                      selection.select(first + rows.length - 1, { toggle: false, extend: true });
                    }}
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
                openIndex={openIndex}
                selection={selection}
                onDelete={deleteSelected}
              />
            ))}
          </NavSection>
        ))}
      </div>
      <SelectionActions selection={selection} onKeyDown={onKeyDown} onDelete={deleteSelected} />
      <DeleteChatsDialog
        projectId={projectId}
        deleting={deleting}
        onOpenChange={(open) => setDeleting((current) => ({ ...current, open }))}
      />
    </>
  );
};
