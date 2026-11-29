import { createFileRoute } from "@tanstack/react-router";
import { ChatError } from "#renderer/features/agent/chat-error.tsx";
import { ChatView } from "#renderer/features/agent/chat-view.tsx";
import { parseChatSearch, toChatItem } from "#renderer/features/navigation/chat-links.ts";
import { usePrepareAgentProviders } from "#renderer/features/agent/use-prepare-agent-providers.ts";

export const Route = createFileRoute("/_app/chats/$chatId")({
  validateSearch: parseChatSearch,
  loader: async ({ context: { queryClient, queries }, params }) => {
    const { chat } = await queryClient.ensureQueryData(queries.chat(params.chatId));
    await Promise.all([
      chat.projectId === null ? null : queryClient.ensureQueryData(queries.favorites(chat.projectId)),
      queryClient.ensureQueryData(queries.agentProviders()),
    ]);
  },
  component: Chat,
  errorComponent: ChatError,
});

function Chat() {
  const { chatId } = Route.useParams();
  const item = toChatItem(Route.useSearch());
  usePrepareAgentProviders();
  return <ChatView key={chatId} chatId={chatId} item={item} />;
}
