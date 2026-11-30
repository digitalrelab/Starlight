import { Delete02Icon, GitPullRequestIcon, PencilEdit02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { type Chat, chatReference } from "@starlight/client";
import { Menu } from "@starlight/ui";
import { FavoriteMenuItem } from "#renderer/features/favorites/favorite-controls.tsx";
import { mostUrgentOf } from "#renderer/features/pull-requests/chat-pull-requests.ts";
import { useConfirmDeleteChats } from "./delete-chats.tsx";
import { useChatPullRequests } from "./use-chat-pull-requests.ts";

interface Props {
  readonly chat: Chat;
  readonly onRename: () => void;
}

export const ChatMenuItems = ({ chat, onRename }: Props) => {
  const { id, projectId, title } = chat;
  const pullRequest = mostUrgentOf(useChatPullRequests(chat));
  const confirmDelete = useConfirmDeleteChats();
  return (
    <>
      <Menu.Item icon={PencilEdit02Icon} onClick={onRename}>
        Rename
      </Menu.Item>
      <FavoriteMenuItem projectId={projectId} target={chatReference(id)} />
      {pullRequest ? (
        <Menu.Item icon={GitPullRequestIcon} onClick={() => window.open(pullRequest.url)}>
          Open Pull Request
        </Menu.Item>
      ) : null}
      <Menu.Separator />
      <Menu.Item icon={Delete02Icon} onClick={() => confirmDelete({ title, chatIds: [id], draftIds: [] })}>
        Delete
      </Menu.Item>
    </>
  );
};
