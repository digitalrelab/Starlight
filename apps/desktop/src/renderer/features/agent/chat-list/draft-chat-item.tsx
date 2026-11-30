import { Delete02Icon, PencilEdit01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Menu, NavItem } from "@starlight/ui";
import { Link } from "@tanstack/react-router";
import { type DraftChat, useDraftTitle } from "#renderer/features/agent/chat-drafts.ts";
import { useConfirmDeleteChats } from "#renderer/features/agent/delete-chats.tsx";
import { newChatLink } from "#renderer/features/navigation/chat-links.ts";
import { DraftGlyph } from "./chat-glyph.tsx";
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

  return (
    <NavItem
      mark={detailed ? undefined : <DraftGlyph />}
      detail={detailed ? <RowDetail icon={PencilEdit01Icon} label="Draft" /> : undefined}
      render={<Link {...newChatLink(projectId, id)} />}
      menu={{
        label: "Draft actions",
        items: rowSelection.menuFor(
          <Menu.Item
            icon={Delete02Icon}
            onClick={() => confirmDelete({ title, chatIds: [], draftIds: [id] })}
          >
            Discard
          </Menu.Item>,
        ),
      }}
      selected={rowSelection.selected}
      onClick={rowSelection.onClick}
    >
      {title}
    </NavItem>
  );
};
