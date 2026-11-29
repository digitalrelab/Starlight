import { ScrollArea } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useDeferredValue } from "react";
import { projectName } from "#renderer/features/projects/project-name.ts";
import { PageHeader } from "#renderer/features/shell/page-header.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { useDraftChats } from "./chat-drafts.ts";
import { type ChatListItem, toChatItems } from "./chat-list/chat-items.ts";
import { ChatList } from "./chat-list/chat-list.tsx";
import { NewChat } from "./new-chat.tsx";

const ACTIVE = "Active";
const RECENT = "Recent";

const FIRST_SHOWN = 30;

const isActive = (item: ChatListItem) => item.kind === "chat" && item.chat.status !== "idle";

const sectionOf = (item: ChatListItem) => (isActive(item) ? ACTIVE : RECENT);

const byUrgency = (a: ChatListItem, b: ChatListItem) =>
  Number(isActive(b)) - Number(isActive(a)) || b.at - a.at;

export const AgentPage = ({ draftId }: { readonly draftId: string | undefined }) => {
  const { queries } = useStarlight();
  const { data: chats } = useSuspenseQuery(queries.chats());
  const { data: projects } = useSuspenseQuery(queries.projects());
  const drafts = useDraftChats();
  const all = toChatItems(chats, drafts);
  const items = useDeferredValue(all, all.toSorted(byUrgency).slice(0, FIRST_SHOWN));

  return (
    <>
      <PageHeader>
        <span className="font-medium">Agent</span>
      </PageHeader>
      <ScrollArea className="flex-1">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-6 pt-16 pb-6">
          <h1 className="text-center text-2xl font-medium text-default">What do you want to work on?</h1>
          <NewChat key={draftId} draftId={draftId} />
          <ChatList
            items={items}
            sectionOf={sectionOf}
            firstSection={ACTIVE}
            projectNameOf={(projectId) => projectName(projects, projectId)}
          />
        </div>
      </ScrollArea>
    </>
  );
};
