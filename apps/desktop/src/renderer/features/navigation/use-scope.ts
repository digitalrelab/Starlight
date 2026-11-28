import { useQuery } from "@tanstack/react-query";
import { useMatch, useParams } from "@tanstack/react-router";
import { useStarlight } from "#renderer/lib/context.ts";

export const useScope = () => {
  const { queries } = useStarlight();
  const { projectId, chatId } = useParams({ strict: false });
  const onAgent = useMatch({ from: "/_app/agent", shouldThrow: false, select: () => true }) === true;
  const { data: chatProjectId } = useQuery({
    ...queries.chat(chatId ?? ""),
    enabled: chatId !== undefined,
    select: ({ chat }) => chat.projectId,
  });
  return { agent: onAgent || chatProjectId === null, projectId: projectId ?? chatProjectId ?? null };
};
