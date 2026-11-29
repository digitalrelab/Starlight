import { Navigation03Icon } from "@hugeicons-pro/core-stroke-rounded";
import { NavItem } from "@starlight/ui";
import { useMatch } from "@tanstack/react-router";
import { useDraftChats } from "#renderer/features/agent/chat-drafts.ts";
import { StatusMark } from "#renderer/features/agent/chat-list/chat-glyph.tsx";
import { useOpenChatItemId } from "#renderer/features/agent/chat-list/chat-items.ts";
import { useStatusOutside } from "#renderer/features/agent/chat-status.ts";
import { newChatLink } from "#renderer/features/navigation/chat-links.ts";
import { useCurrentProject } from "#renderer/features/projects/use-current-project.ts";
import { NavLink } from "./nav-link.tsx";

export const AgentNavItem = () => {
  const projectId = useCurrentProject()?.id ?? null;
  const status = useStatusOutside(projectId);
  const onAgent = useMatch({ from: "/_app/agent", shouldThrow: false, select: () => true }) === true;
  const openId = useOpenChatItemId();
  const draft = useDraftChats().find(({ id }) => id === openId);

  return (
    <NavItem
      icon={Navigation03Icon}
      trailing={status ? <StatusMark status={status} /> : undefined}
      render={<NavLink {...newChatLink()} current={onAgent && draft?.projectId !== projectId} />}
    >
      Agent
    </NavItem>
  );
};
