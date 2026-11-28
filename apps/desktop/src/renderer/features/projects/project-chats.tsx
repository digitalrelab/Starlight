import { MessageAdd01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { Project } from "@starlight/client";
import { NavItem, NavSection } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChatItem } from "#renderer/features/agent/chat-item.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

export const ProjectChats = ({ project }: { readonly project: Project }) => {
  const { queries } = useStarlight();
  const { data: chats } = useSuspenseQuery(queries.chats(project.id));

  return (
    <NavSection title={project.name}>
      <NavItem
        icon={MessageAdd01Icon}
        render={
          <Link to="/p/$projectId/chats" params={{ projectId: project.id }} activeOptions={{ exact: true }} />
        }
      >
        New chat
      </NavItem>
      {chats.map((chat) => (
        <ChatItem key={chat.id} chat={chat} />
      ))}
    </NavSection>
  );
};
