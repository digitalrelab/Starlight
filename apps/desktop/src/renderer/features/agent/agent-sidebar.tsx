import { NavSection } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { BackToAppButton, BackToAppNavItem } from "#renderer/features/shell/back-to-app.tsx";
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
    <Sidebar footer={<BackToAppButton />}>
      <div className="flex flex-col gap-1">
        <BackToAppNavItem />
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
