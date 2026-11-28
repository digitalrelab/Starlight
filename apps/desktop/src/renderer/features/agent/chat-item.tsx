import { Delete02Icon, PencilEdit01Icon, PencilEdit02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { type Chat, chatReference } from "@starlight/client";
import { type Glyph, Menu, NavItem, RenameInput } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { Link, useParams } from "@tanstack/react-router";
import { useState } from "react";
import { FavoriteMenuItem } from "#renderer/features/favorites/favorite-controls.tsx";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { useHasDraft } from "./chat-drafts.ts";
import type { RowSelection } from "./chat-selection.tsx";
import { DeleteChatsDialog } from "./delete-chats-dialog.tsx";

interface Props {
  readonly chat: Chat;
  readonly icon?: Glyph;
  readonly selection?: RowSelection;
}

export const ChatItem = ({ chat, icon, selection }: Props) => {
  const { id, projectId, title } = chat;
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { mutations } = useStarlight();
  const rename = useMutation(mutations.renameChat());
  const { chatId } = useParams({ strict: false });
  const drafted = useHasDraft(id) && chatId !== id;

  if (renaming) {
    return (
      <RenameInput
        autoFocus
        value={title}
        aria-label="Chat title"
        onRename={(next) => rename.mutate({ chatId: id, title: next })}
        onClose={() => setRenaming(false)}
      />
    );
  }

  const items = (
    <>
      <Menu.Item icon={PencilEdit02Icon} onClick={() => setRenaming(true)}>
        Rename
      </Menu.Item>
      {projectId === null ? null : <FavoriteMenuItem projectId={projectId} target={chatReference(id)} />}
      <Menu.Separator />
      <Menu.Item icon={Delete02Icon} onClick={() => setDeleting(true)}>
        Delete
      </Menu.Item>
    </>
  );

  return (
    <>
      <NavItem
        render={<Link {...chatLink(chat)} />}
        menu={{ label: "Chat actions", items: selection ? selection.menuFor(items) : items }}
        selected={selection?.selected}
        onClick={selection?.onClick}
        icon={drafted ? PencilEdit01Icon : icon}
        tone={drafted ? "warning" : "neutral"}
      >
        {title}
      </NavItem>
      <DeleteChatsDialog
        projectId={projectId}
        title={title}
        deleting={{ open: deleting, chats: [id], drafts: [] }}
        onOpenChange={setDeleting}
      />
    </>
  );
};
