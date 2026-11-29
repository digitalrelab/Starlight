import { Navigation03Icon } from "@hugeicons-pro/core-stroke-rounded";
import { NavItem } from "@starlight/ui";
import { useMatch } from "@tanstack/react-router";
import { useDraftChats } from "#renderer/features/agent/chat-drafts.ts";
import { useOpenChatItemId } from "#renderer/features/agent/chat-list/chat-items.ts";
import { newChatLink } from "#renderer/features/navigation/chat-links.ts";
import { NavLink } from "./nav-link.tsx";

export const AgentNavItem = ({ projectId }: { readonly projectId: string }) => {
  const onAgent =
    useMatch({ from: "/_app/p/$projectId/agent", shouldThrow: false, select: () => true }) === true;
  const openId = useOpenChatItemId();
  const onDraft = useDraftChats().some(({ id }) => id === openId);

  return (
    <NavItem
      icon={Navigation03Icon}
      render={<NavLink {...newChatLink(projectId)} current={onAgent && !onDraft} />}
    >
      Agent
    </NavItem>
  );
};
