import { TrashIcon } from "@starlight/icons";
import { Menu, NavItem } from "@starlight/ui";
import { Link } from "@tanstack/react-router";
import { type DraftChat, useDraftTitle } from "#renderer/features/agent/chat-drafts.ts";
import { useConfirmDeleteChats } from "#renderer/features/agent/delete-chats.tsx";
import { newChatLink } from "#renderer/features/navigation/chat-links.ts";
import { OpenMenuItems } from "#renderer/features/navigation/open-menu-items.tsx";
import { DRAFT_LABEL, DraftGlyph } from "./chat-glyph.tsx";
import { RowDetail } from "./row-detail.tsx";
import type { RowSelection } from "./row-selection.tsx";

interface Props {
  readonly draft: DraftChat;
  readonly detailed: boolean;
  readonly rowSelection: RowSelection;
}

export const DraftChatItem = ({ draft, detailed, rowSelection }: Props) => {
  const { id, projectId } = draft;
  const confirmDelete = useConfirmDeleteChats();
  const title = useDraftTitle(id) || "New Chat";
  const link = newChatLink(projectId, id);

  return (
    <NavItem
      icon={<DraftGlyph />}
      detail={detailed ? <RowDetail label={DRAFT_LABEL} /> : undefined}
      render={<Link {...link} />}
      menu={{
        label: "Draft actions",
        items: rowSelection.menuFor(
          <OpenMenuItems open={link}>
            <Menu.Item icon={TrashIcon} onClick={() => confirmDelete({ title, chatIds: [], draftIds: [id] })}>
              Discard
            </Menu.Item>
          </OpenMenuItems>,
        ),
      }}
      selected={rowSelection.selected}
      onClick={rowSelection.onClick}
    >
      {title}
    </NavItem>
  );
};
