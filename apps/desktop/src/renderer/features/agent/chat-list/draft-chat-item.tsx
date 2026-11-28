import { Delete02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Menu, NavItem } from "@starlight/ui";
import { Link } from "@tanstack/react-router";
import { type DraftChat, useDraftTitle } from "#renderer/features/agent/chat-drafts.ts";
import { newChatLink } from "#renderer/features/navigation/chat-links.ts";
import { DraftGlyph } from "./chat-glyph.tsx";
import { useConfirmDeleteChats } from "./delete-chats.tsx";
import type { RowSelection } from "./row-selection.tsx";

interface Props {
  readonly draft: DraftChat;
  readonly projectName: string | undefined;
  readonly rowSelection: RowSelection;
}

export const DraftChatItem = ({ draft, projectName, rowSelection }: Props) => {
  const { id } = draft;
  const confirmDelete = useConfirmDeleteChats();
  const title = useDraftTitle(id) || "New Chat";

  return (
    <NavItem
      icon={<DraftGlyph />}
      detail={projectName}
      render={<Link {...newChatLink(id)} />}
      menu={{
        label: "Draft actions",
        items: rowSelection.menuFor(
          <>
            <Menu.Separator />
            <Menu.Item icon={Delete02Icon} onClick={() => confirmDelete({ title, chats: [], drafts: [id] })}>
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
