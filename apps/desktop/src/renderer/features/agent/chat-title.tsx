import { type Chat, chatReference } from "@starlight/client";
import { ActionsMenu, TITLE_FIELD, TitleButton } from "@starlight/ui";
import { useState } from "react";
import { FavoriteButton } from "#renderer/features/favorites/favorite-controls.tsx";
import { ChatMenuItems } from "./chat-menu-items.tsx";
import { ChatNameField } from "./chat-name-field.tsx";

export const ChatTitle = ({ chat }: { readonly chat: Chat }) => {
  const { id, projectId, title } = chat;
  const [renaming, setRenaming] = useState(false);
  const rename = () => setRenaming(true);

  return (
    <>
      <span className="-ml-1.5 flex min-w-0 font-medium">
        {renaming ? (
          <ChatNameField chat={chat} onEnd={() => setRenaming(false)} className={TITLE_FIELD} />
        ) : (
          <TitleButton aria-label={`Rename ${title}`} onClick={rename}>
            <span className="truncate">{title}</span>
          </TitleButton>
        )}
      </span>
      <FavoriteButton projectId={projectId} target={chatReference(id)} name={title} />
      <ActionsMenu label="Chat actions" size="sm">
        <ChatMenuItems chat={chat} onRename={rename} />
      </ActionsMenu>
    </>
  );
};
