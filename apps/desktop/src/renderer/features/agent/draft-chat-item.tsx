import { Delete02Icon, PencilEdit01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Menu, NavItem } from "@starlight/ui";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { newChatLink } from "#renderer/features/navigation/chat-links.ts";
import { type DraftChat, useDraftTitle } from "./chat-drafts.ts";
import type { RowSelection } from "./chat-selection.tsx";
import { DeleteChatsDialog } from "./delete-chats-dialog.tsx";

interface Props {
  readonly draft: DraftChat;
  readonly selection: RowSelection;
}

export const DraftChatItem = ({ draft, selection }: Props) => {
  const { id, projectId } = draft;
  const [discarding, setDiscarding] = useState(false);
  const title = useDraftTitle(id) || "New Chat";

  return (
    <>
      <NavItem
        icon={PencilEdit01Icon}
        tone="warning"
        render={<Link {...newChatLink(projectId, id)} />}
        menu={{
          label: "Draft actions",
          items: selection.menuFor(
            <>
              <Menu.Separator />
              <Menu.Item icon={Delete02Icon} onClick={() => setDiscarding(true)}>
                Discard
              </Menu.Item>
            </>,
          ),
        }}
        selected={selection.selected}
        onClick={selection.onClick}
      >
        {title}
      </NavItem>
      <DeleteChatsDialog
        projectId={projectId}
        title={title}
        deleting={{ open: discarding, chats: [], drafts: [id] }}
        onOpenChange={setDiscarding}
      />
    </>
  );
};
