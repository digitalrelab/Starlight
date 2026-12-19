import { createFileRoute } from "@tanstack/react-router";
import { ChatError } from "#renderer/features/agent/chat-error.tsx";
import { ChatView } from "#renderer/features/agent/chat-view.tsx";
import { usePrepareAgentProviders } from "#renderer/features/agent/use-prepare-agent-providers.ts";

export const Route = createFileRoute("/_app/p/$projectId/chats/$chatId")({
  loader: ({ context: { queryClient, queries }, params }) => {
    const loadChatWithRepositories = async () => {
      const query = queries.chat(params.chatId);
      const cached =
        queryClient.getQueryData(query.queryKey)?.chat ??
        queryClient.getQueryData(queries.chats().queryKey)?.find(({ id }) => id === params.chatId);
      const projectId = cached ? cached.workingProjectId : params.projectId;
      if (projectId !== null) void queryClient.prefetchQuery(queries.repositories(projectId));
      const { chat } = await queryClient.ensureQueryData(query);
      if (chat.workingProjectId === null) return;
      await queryClient.ensureQueryData(queries.repositories(chat.workingProjectId)).catch(() => null);
    };
    return Promise.all([loadChatWithRepositories(), queryClient.ensureQueryData(queries.agentProviders())]);
  },
  component: Chat,
  errorComponent: ChatError,
});

function Chat() {
  const { chatId } = Route.useParams();
  usePrepareAgentProviders();
  return <ChatView key={chatId} chatId={chatId} />;
}
