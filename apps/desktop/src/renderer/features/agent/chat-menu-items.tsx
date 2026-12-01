import { Delete02Icon, GitPullRequestIcon, PencilEdit02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { type Chat, chatReference, copyIdOf } from "@starlight/client";
import { Menu } from "@starlight/ui";
import { FavoriteMenuItem } from "#renderer/features/favorites/favorite-controls.tsx";
import { ShowCopyMenuItem } from "#renderer/features/worktrees/show-copy-controls.tsx";
import { useConfirmDeleteChats } from "./delete-chats.tsx";
import { MarkUnreadMenuItem } from "./read-menu-items.tsx";
import { useMostUrgentPullRequest } from "./use-chat-pull-requests.ts";

interface Props {
  readonly chat: Chat;
  readonly onRename: () => void;
  readonly onMarkUnread?: (() => void) | undefined;
}

export const ChatMenuItems = ({ chat, onRename, onMarkUnread }: Props) => {
  const { id, projectId, title } = chat;
  const pullRequest = useMostUrgentPullRequest(chat);
  const copyId = copyIdOf(chat);
  const confirmDelete = useConfirmDeleteChats();
  return (
    <>
      <MarkUnreadMenuItem chatId={id} onMark={onMarkUnread} />
      <Menu.Item icon={PencilEdit02Icon} onClick={onRename}>
        Rename
      </Menu.Item>
      <FavoriteMenuItem projectId={projectId} target={chatReference(id)} />
      {pullRequest || copyId !== null ? <Menu.Separator /> : null}
      {pullRequest ? (
        <Menu.Item icon={GitPullRequestIcon} onClick={() => window.open(pullRequest.url)}>
          Open Pull Request
        </Menu.Item>
      ) : null}
      {copyId === null ? null : <ShowCopyMenuItem copyId={copyId} />}
      <Menu.Separator />
      <Menu.Item icon={Delete02Icon} onClick={() => confirmDelete({ title, chatIds: [id], draftIds: [] })}>
        Delete
      </Menu.Item>
    </>
  );
};
