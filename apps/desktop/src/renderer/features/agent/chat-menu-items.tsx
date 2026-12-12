import { type Chat, chatReference, copyIdOf, referenceUrl } from "@starlight/client";
import { GitPullRequestIcon, LinkIcon, PencilSquareIcon, TrashIcon } from "@starlight/icons";
import { markdownLink } from "@starlight/markdown";
import { Menu } from "@starlight/ui";
import { FavoriteMenuItem } from "#renderer/features/favorites/favorite-controls.tsx";
import { ShowCopyMenuItem } from "#renderer/features/worktrees/show-copy-controls.tsx";
import { copyText } from "#renderer/lib/clipboard.ts";
import { useHasDraft } from "./chat-drafts.ts";
import { requestChatRename } from "./chat-rename.tsx";
import { useConfirmDeleteChats } from "./delete-chats.tsx";
import { useMostUrgentPullRequest } from "./use-chat-pull-requests.ts";

interface Props {
  readonly chat: Chat;
  readonly onRename?: (() => void) | undefined;
}

const copyLink = ({ id, title }: Chat) =>
  void copyText(markdownLink(title, referenceUrl(chatReference(id))), "Couldn’t copy the link");

export const ChatMenuItems = ({ chat, onRename }: Props) => {
  const { id, projectId, title } = chat;
  const pullRequest = useMostUrgentPullRequest(chat);
  const copyId = copyIdOf(chat);
  const confirmDelete = useConfirmDeleteChats();
  const hasDraft = useHasDraft(id);
  return (
    <>
      <Menu.Item icon={PencilSquareIcon} onClick={onRename ?? (() => requestChatRename(chat))}>
        Rename
      </Menu.Item>
      <FavoriteMenuItem projectId={projectId} target={chatReference(id)} />
      <Menu.Item icon={LinkIcon} onClick={() => copyLink(chat)}>
        Copy Link
      </Menu.Item>
      {pullRequest || copyId !== null ? <Menu.Separator /> : null}
      {pullRequest ? (
        <Menu.Item icon={GitPullRequestIcon} onClick={() => window.open(pullRequest.url)}>
          Open Pull Request
        </Menu.Item>
      ) : null}
      {copyId === null ? null : <ShowCopyMenuItem copyId={copyId} />}
      <Menu.Separator />
      {hasDraft ? (
        <Menu.Item icon={TrashIcon} onClick={() => confirmDelete({ title, chatIds: [], draftIds: [id] })}>
          Discard Draft
        </Menu.Item>
      ) : null}
      <Menu.Item icon={TrashIcon} onClick={() => confirmDelete({ title, chatIds: [id], draftIds: [] })}>
        Delete
      </Menu.Item>
    </>
  );
};
