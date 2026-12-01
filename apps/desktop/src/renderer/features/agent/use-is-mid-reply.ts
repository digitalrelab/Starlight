import { isMidReply } from "@starlight/client";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

export const useIsMidReply = (chatId: string) => {
  const { queries } = useStarlight();
  const { data: midReply } = useSuspenseQuery({
    ...queries.chats(),
    select: (chats) => chats.some(({ id, status }) => id === chatId && isMidReply(status)),
  });
  return midReply;
};
