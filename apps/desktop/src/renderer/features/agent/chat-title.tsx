import { MoreHorizontalIcon } from "@hugeicons-pro/core-stroke-rounded";
import { chatReference, type ChatSummary } from "@starlight/client";
import { IconButton, Menu } from "@starlight/ui";
import { useState } from "react";
import { FavoriteButton } from "#renderer/features/favorites/favorite-controls.tsx";
import { ChatMenuItems } from "./chat-menu-items.tsx";
import { ChatRenameInput } from "./chat-rename-input.tsx";

interface Props {
  readonly chat: Pick<ChatSummary, "id" | "projectId" | "title">;
}

export const ChatTitle = ({ chat }: Props) => {
  const { id, projectId, title } = chat;
  const [renaming, setRenaming] = useState(false);

  if (renaming) {
    return (
      <ChatRenameInput
        chat={chat}
        onClose={() => setRenaming(false)}
        className="-ml-2 w-auto max-w-full min-w-0 field-sizing-content font-medium"
      />
    );
  }

  return (
    <>
      <span className="truncate font-medium">{title}</span>
      <FavoriteButton projectId={projectId} target={chatReference(id)} name={title} className="ml-1.5" />
      <Menu.Root>
        <Menu.Trigger
          render={
            <IconButton size="sm" icon={MoreHorizontalIcon} label="Chat actions" className="shrink-0" />
          }
        />
        <Menu.Popup>
          <ChatMenuItems chat={chat} onRename={() => setRenaming(true)} />
        </Menu.Popup>
      </Menu.Root>
    </>
  );
};
