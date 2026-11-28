import { useQuery } from "@tanstack/react-query";
import { useParams } from "@tanstack/react-router";
import { useStarlight } from "#renderer/lib/context.ts";

export const useOpenChatProject = (): string | null | undefined => {
  const { queries } = useStarlight();
  const { chatId } = useParams({ strict: false });
  const { data } = useQuery({
    ...queries.chat(chatId ?? ""),
    enabled: chatId !== undefined,
    select: ({ chat }) => chat.projectId,
  });
  return chatId === undefined ? undefined : data;
};
