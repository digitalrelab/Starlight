import { useMatch } from "@tanstack/react-router";

const select = () => true;

export const useIsAgentOrChatPage = () => {
  const onAgent = useMatch({ from: "/_app/p/$projectId/agent", shouldThrow: false, select });
  const onChat = useMatch({ from: "/_app/p/$projectId/chats/$chatId", shouldThrow: false, select });
  return onAgent ?? onChat ?? false;
};
