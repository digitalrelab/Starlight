import { type Chat, chatReference } from "@starlight/client";
import { ActionsMenu } from "@starlight/ui";
import { useState } from "react";
import { FavoriteButton } from "#renderer/features/favorites/favorite-controls.tsx";
import { ChatMenuItems } from "./chat-menu-items.tsx";
import { ChatRenameInput } from "./chat-rename-input.tsx";

interface Props {
  readonly chat: Chat;
}

export const ChatTitle = ({ chat }: Props) => {
  const { id, projectId, title } = chat;
  const [renaming, setRenaming] = useState(false);

  if (renaming) {
    return (
      <ChatRenameInput
        chat={chat}
        onClose={() => setRenaming(false)}
        className="-ml-2 w-auto min-w-0 field-sizing-content font-medium"
      />
    );
  }

  return (
    <>
      <span className="truncate font-medium">{title}</span>
      <FavoriteButton projectId={projectId} target={chatReference(id)} name={title} className="ml-1.5" />
      <ActionsMenu label="Chat actions" size="sm">
        <ChatMenuItems chat={chat} onRename={() => setRenaming(true)} />
      </ActionsMenu>
    </>
  );
};
