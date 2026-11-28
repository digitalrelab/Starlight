import { MessageAdd01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { NavItem } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ListedChat, listedKey, useChatList } from "#renderer/features/agent/chat-list.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

export const ProjectChats = ({ projectId }: { readonly projectId: string }) => {
  const { queries } = useStarlight();
  const { data: chats } = useSuspenseQuery(queries.chats(projectId));
  const listed = useChatList(chats, projectId);

  return (
    <div className="flex flex-col gap-px pl-4">
      <NavItem
        icon={MessageAdd01Icon}
        render={<Link to="/p/$projectId/chats" params={{ projectId }} activeOptions={{ exact: true }} />}
      >
        New chat
      </NavItem>
      {listed.map((each) => (
        <ListedChat key={listedKey(each)} listed={each} />
      ))}
    </div>
  );
};
