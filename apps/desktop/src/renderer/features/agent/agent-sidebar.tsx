import { ArrowLeft01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { IconButton, NavItem, NavSection } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Sidebar } from "#renderer/features/shell/sidebar.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatRecency } from "#renderer/lib/format.ts";
import { useChatItems } from "./chat-items.tsx";
import { NewChatNavItem } from "./new-chat-nav-item.tsx";

export const AgentSidebar = () => {
  const { queries } = useStarlight();
  const { data: chats } = useSuspenseQuery(queries.chats(null));
  const items = useChatItems(chats, null);

  return (
    <Sidebar footer={<IconButton icon={ArrowLeft01Icon} label="Back to app" render={<Link to="/" />} />}>
      <div className="flex flex-col gap-1">
        <NavItem icon={ArrowLeft01Icon} render={<Link to="/" />}>
          Back to app
        </NavItem>
        <NewChatNavItem projectId={null} />
      </div>
      {[...Map.groupBy(items, ({ at }) => formatRecency(at))].map(([recency, group]) => (
        <NavSection key={recency} title={recency}>
          {group.map(({ item }) => item)}
        </NavSection>
      ))}
    </Sidebar>
  );
};
