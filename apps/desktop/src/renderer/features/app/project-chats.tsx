import { chatReference } from "@starlight/client";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useChatItems } from "#renderer/features/agent/chat-list/chat-items.ts";
import { ChatList } from "#renderer/features/agent/chat-list/chat-list.tsx";
import { useFavorites } from "#renderer/features/favorites/favorites.ts";
import { useStarlight } from "#renderer/lib/context.ts";

export const ProjectChats = ({ projectId }: { readonly projectId: string }) => {
  const { queries } = useStarlight();
  const { data: chats } = useSuspenseQuery(queries.chats(projectId));
  const { isFavorite } = useFavorites(projectId);
  const items = useChatItems(
    chats.filter(({ id }) => !isFavorite(chatReference(id))),
    projectId,
  );

  return <ChatList key={projectId} projectId={projectId} items={items} titleOf={() => "Chats"} />;
};
