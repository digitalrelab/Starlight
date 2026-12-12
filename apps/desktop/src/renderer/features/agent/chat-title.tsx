import { type Chat, chatReference } from "@starlight/client";
import { ActionsMenu, TitleButton, titleField } from "@starlight/ui";
import { useRef, useState } from "react";
import { FavoriteButton } from "#renderer/features/favorites/favorite-controls.tsx";
import { useInlineRename } from "#renderer/lib/inline-renames.ts";
import { ChatMenuItems } from "./chat-menu-items.tsx";
import { ChatNameField } from "./chat-name-field.tsx";

export const ChatTitle = ({ chat }: { readonly chat: Chat }) => {
  const { id, projectId, title } = chat;
  const [renaming, setRenaming] = useState(false);
  const titleButton = useRef<HTMLButtonElement>(null);
  const rename = () => setRenaming(true);
  useInlineRename(chatReference(id), rename);

  return (
    <>
      <span className="-ml-1.5 flex min-w-0 font-medium">
        {renaming ? (
          <ChatNameField
            chat={chat}
            onEnd={() => setRenaming(false)}
            finalFocus={titleButton}
            className={titleField}
          />
        ) : (
          <TitleButton ref={titleButton} aria-label={`Rename ${title}`} onClick={rename}>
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
