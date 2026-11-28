import { MessageAdd01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { NavItem } from "@starlight/ui";
import { Link } from "@tanstack/react-router";
import { newChatLink } from "#renderer/features/navigation/chat-links.ts";

export const NewChatNavItem = ({ projectId }: { readonly projectId: string | null }) => (
  <NavItem
    icon={MessageAdd01Icon}
    render={<Link {...newChatLink(projectId)} activeOptions={{ exact: true }} />}
  >
    New Chat
  </NavItem>
);
