import { chatReference } from "@starlight/client";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useDraftChats } from "#renderer/features/agent/chat-drafts.ts";
import { toChatItems } from "#renderer/features/agent/chat-list/chat-items.ts";
import { ChatList } from "#renderer/features/agent/chat-list/chat-list.tsx";
import { useFavorites } from "#renderer/features/favorites/favorites.ts";
import { useRefreshPullRequests } from "#renderer/features/pull-requests/use-pull-requests.ts";
import { useOnlyRepository } from "#renderer/features/repositories/use-only-repository.ts";
import { useStarlight } from "#renderer/lib/context.ts";

interface Props {
  readonly projectId: string;
  readonly viewport: HTMLElement | null;
}

export const ProjectChats = ({ projectId, viewport }: Props) => {
  const { queries } = useStarlight();
  const { data: chats } = useSuspenseQuery({
    ...queries.chats(),
    select: (all) => all.filter((chat) => chat.projectId === projectId),
  });
  const { favorites, isFavorite } = useFavorites(projectId);
  const drafts = useDraftChats();
  const { data: repository, isFetched } = useOnlyRepository(projectId);
  useRefreshPullRequests(projectId);
  const items = toChatItems(
    chats.filter(({ id }) => !isFavorite(chatReference(id))),
    drafts.filter((draft) => draft.projectId === projectId),
  );

  return isFetched ? (
    <ChatList
      key={projectId}
      viewport={viewport}
      items={items}
      repositoryName={repository?.name}
      belowFavorites={favorites.length > 0}
    />
  ) : null;
};
