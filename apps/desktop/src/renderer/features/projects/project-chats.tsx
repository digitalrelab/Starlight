import { MessageAdd01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { NavItem, NavSection } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useChatItems } from "#renderer/features/agent/chat-items.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

export const ProjectChats = ({ projectId }: { readonly projectId: string }) => {
  const { queries } = useStarlight();
  const { data: chats } = useSuspenseQuery(queries.chats(projectId));
  const items = useChatItems(chats, projectId);

  return (
    <>
      <NavItem
        icon={MessageAdd01Icon}
        render={<Link to="/p/$projectId/chats" params={{ projectId }} activeOptions={{ exact: true }} />}
      >
        New chat
      </NavItem>
      {items.length > 0 ? <NavSection title="Chats">{items.map(({ item }) => item)}</NavSection> : null}
    </>
  );
};
