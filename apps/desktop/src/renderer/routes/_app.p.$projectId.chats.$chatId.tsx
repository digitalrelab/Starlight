import { createFileRoute } from "@tanstack/react-router";
import { ChatError } from "#renderer/features/agent/chat-error.tsx";
import { ChatView } from "#renderer/features/agent/chat-view.tsx";
import { usePrepareAgentProviders } from "#renderer/features/agent/use-prepare-agent-providers.ts";

export const Route = createFileRoute("/_app/p/$projectId/chats/$chatId")({
  loader: ({ context: { queryClient, queries }, params }) =>
    Promise.all([
      queryClient.ensureQueryData(queries.chat(params.chatId)),
      queryClient.ensureQueryData(queries.agentProviders()),
    ]),
  component: Chat,
  errorComponent: ChatError,
});

function Chat() {
  const { chatId } = Route.useParams();
  usePrepareAgentProviders();
  return <ChatView key={chatId} chatId={chatId} />;
}
