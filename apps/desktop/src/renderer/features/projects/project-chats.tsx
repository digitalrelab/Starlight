import { chatReference } from "@starlight/client";
import { NavSection } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useChatItems } from "#renderer/features/agent/chat-items.tsx";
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

  return items.length > 0 ? <NavSection title="Chats">{items.map(({ item }) => item)}</NavSection> : null;
};
