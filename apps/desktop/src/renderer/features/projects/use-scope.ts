import { useStore } from "@starlight/store";
import { useQuery } from "@tanstack/react-query";
import { useMatch, useParams } from "@tanstack/react-router";
import { useStarlight } from "#renderer/lib/context.ts";
import { latestProject } from "./project-memory.ts";

export const useScope = () => {
  const { queries } = useStarlight();
  const { projectId, chatId } = useParams({ strict: false });
  const inApp = useMatch({ from: "/_app", shouldThrow: false, select: () => true }) === true;
  const latest = useStore(latestProject);
  const { data: current } = useQuery({
    ...queries.projects(),
    select: (projects) => (projects.find(({ id }) => id === latest) ?? projects[0])?.id,
  });
  const { data: chatProjectId } = useQuery({
    ...queries.chat(chatId ?? ""),
    enabled: chatId !== undefined,
    select: ({ chat }) => chat.projectId,
  });
  return {
    projectId: projectId ?? (inApp ? current : undefined) ?? null,
    chatProjectId: chatId === undefined ? undefined : chatProjectId,
  };
};
