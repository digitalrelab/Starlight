import { createFileRoute } from "@tanstack/react-router";
import { ChatError } from "#renderer/features/agent/chat-error.tsx";
import { ChatView } from "#renderer/features/agent/chat-view.tsx";
import { usePrepareAgentProviders } from "#renderer/features/agent/use-prepare-agent-providers.ts";

export const Route = createFileRoute("/_app/p/$projectId/chats/$chatId")({
  loader: {
    handler: ({ context: { queryClient, queries }, params }) => {
      const loadChatWithRepositories = async () => {
        const { chat } = await queryClient.ensureQueryData(queries.chat(params.chatId));
        if (chat.workingProjectId === null) return;
        await queryClient.ensureQueryData(queries.repositories(chat.workingProjectId)).catch(() => null);
      };
      return Promise.all([loadChatWithRepositories(), queryClient.ensureQueryData(queries.agentProviders())]);
    },
    staleReloadMode: "blocking",
  },
  component: Chat,
  errorComponent: ChatError,
});

function Chat() {
  const { chatId } = Route.useParams();
  usePrepareAgentProviders();
  return <ChatView key={chatId} chatId={chatId} />;
}
