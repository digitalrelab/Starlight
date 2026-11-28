import { NavSection } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useChatItems } from "#renderer/features/agent/chat-items.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

export const ProjectChats = ({ projectId }: { readonly projectId: string }) => {
  const { queries } = useStarlight();
  const { data: chats } = useSuspenseQuery(queries.chats(projectId));
  const items = useChatItems(chats, projectId);

  return items.length > 0 ? <NavSection title="Chats">{items.map(({ item }) => item)}</NavSection> : null;
};
