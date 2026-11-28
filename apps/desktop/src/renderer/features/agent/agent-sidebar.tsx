import { useSuspenseQuery } from "@tanstack/react-query";
import { BackToAppButton, BackToAppNavItem } from "#renderer/features/shell/back-to-app.tsx";
import { Sidebar } from "#renderer/features/shell/sidebar.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatRecency } from "#renderer/lib/format.ts";
import { useChatItems } from "./chat-list/chat-items.ts";
import { ChatList } from "./chat-list/chat-list.tsx";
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
      <ChatList projectId={null} items={items} titleOf={({ at }) => formatRecency(at)} />
    </Sidebar>
  );
};
