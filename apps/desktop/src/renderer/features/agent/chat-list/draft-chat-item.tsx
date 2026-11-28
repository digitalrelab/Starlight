import { Delete02Icon, PencilEdit01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Menu, NavItem } from "@starlight/ui";
import { Link } from "@tanstack/react-router";
import { newChatLink } from "#renderer/features/navigation/chat-links.ts";
import { type DraftChat, useDraftTitle } from "#renderer/features/agent/chat-drafts.ts";
import type { RowSelection } from "./row-selection.tsx";
import { useConfirmDeleteChats } from "./delete-chats.tsx";

interface Props {
  readonly draft: DraftChat;
  readonly rowSelection: RowSelection;
}

export const DraftChatItem = ({ draft, rowSelection }: Props) => {
  const { id, projectId } = draft;
  const confirmDelete = useConfirmDeleteChats();
  const title = useDraftTitle(id) || "New Chat";

  return (
    <NavItem
      icon={PencilEdit01Icon}
      tone="warning"
      render={<Link {...newChatLink(projectId, id)} />}
      menu={{
        label: "Draft actions",
        items: rowSelection.menuFor(
          <>
            <Menu.Separator />
            <Menu.Item
              icon={Delete02Icon}
              onClick={() => confirmDelete({ projectId, title, chats: [], drafts: [id] })}
            >
              Discard
            </Menu.Item>
          </>,
        ),
      }}
      selected={rowSelection.selected}
      onClick={rowSelection.onClick}
    >
      {title}
    </NavItem>
  );
};
