import { Delete02Icon, PencilEdit01Icon, PencilEdit02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { type Chat, chatReference } from "@starlight/client";
import { ConfirmDialog, type Glyph, Menu, NavItem, RenameInput } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { useState } from "react";
import { FavoriteMenuItem } from "#renderer/features/favorites/favorite-controls.tsx";
import { chatLink, newChatLink } from "#renderer/features/navigation/chat-links.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { chatDraft, useHasDraft } from "./chat-drafts.ts";

interface Props {
  readonly chat: Chat;
  readonly icon?: Glyph;
}

export const ChatItem = ({ chat, icon }: Props) => {
  const { id, projectId, title } = chat;
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { mutations } = useStarlight();
  const rename = useMutation(mutations.renameChat());
  const remove = useMutation(mutations.deleteChat());
  const navigate = useNavigate();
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
        menu={{ label: "Chat actions", items }}
        icon={drafted ? PencilEdit01Icon : icon}
        tone={drafted ? "warning" : "neutral"}
      >
        {title}
      </NavItem>
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        action="Delete chat"
        subject={title}
        message="The chat and its replies are deleted for good."
        icon={Delete02Icon}
        onConfirm={async () => {
          if (chatId === id) await navigate(newChatLink(projectId));
          remove.mutate(id, { onSuccess: () => chatDraft(id).set("") });
        }}
      />
    </>
  );
};
