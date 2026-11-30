import { Delete02Icon, PencilEdit02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { chatReference, type ChatSummary } from "@starlight/client";
import { Menu } from "@starlight/ui";
import { FavoriteMenuItem } from "#renderer/features/favorites/favorite-controls.tsx";
import { useConfirmDeleteChats } from "./chat-list/delete-chats.tsx";

interface Props {
  readonly chat: Pick<ChatSummary, "id" | "projectId" | "title">;
  readonly onRename: () => void;
}

export const ChatMenuItems = ({ chat: { id, projectId, title }, onRename }: Props) => {
  const confirmDelete = useConfirmDeleteChats();
  return (
    <>
      <Menu.Item icon={PencilEdit02Icon} onClick={onRename}>
        Rename
      </Menu.Item>
      <FavoriteMenuItem projectId={projectId} target={chatReference(id)} />
      <Menu.Separator />
      <Menu.Item icon={Delete02Icon} onClick={() => confirmDelete({ title, chats: [id], drafts: [] })}>
        Delete
      </Menu.Item>
    </>
  );
};
