import { createFileRoute, Outlet } from "@tanstack/react-router";
import { DeleteChatsProvider } from "#renderer/features/agent/delete-chats.tsx";
import { useOpenNewChat } from "#renderer/features/agent/use-open-new-chat.ts";
import { MainSidebar } from "#renderer/features/app/main-sidebar.tsx";
import { AskAgentContext } from "#renderer/features/entry-actions/ask-agent.tsx";
import { useCurrentProject } from "#renderer/features/projects/use-current-project.ts";
import { useProjectEntries } from "#renderer/features/projects/use-project-entries.ts";

export const Route = createFileRoute("/_app")({
  loader: ({ context: { queryClient, queries } }) =>
    Promise.all([
      queryClient.ensureQueryData(queries.projects()),
      queryClient.ensureQueryData(queries.chats()),
    ]),
  component: AppLayout,
});

function AppLayout() {
  const projectId = useCurrentProject()?.id ?? null;
  useProjectEntries(projectId);
  const openNewChat = useOpenNewChat();

  return (
    <AskAgentContext value={openNewChat}>
      <DeleteChatsProvider>
        <MainSidebar />
        <Outlet />
      </DeleteChatsProvider>
    </AskAgentContext>
  );
}
