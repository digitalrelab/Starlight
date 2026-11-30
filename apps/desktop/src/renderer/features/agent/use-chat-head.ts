import { useSuspenseQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

export const useChatHead = (chatId: string) => {
  const { queries } = useStarlight();
  const { data: head } = useSuspenseQuery({
    ...queries.chats(),
    select: (chats) => chats.find(({ id }) => id === chatId)?.head ?? null,
  });
  return head;
};
