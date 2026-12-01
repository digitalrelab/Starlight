import type { AgentProcess, Chat } from "@starlight/client";
import { PanelCard } from "@starlight/ui";
import { InspectorCards } from "#renderer/features/inspector/cards.tsx";
import { useOnlyRepository } from "#renderer/features/repositories/use-only-repository.ts";
import { definePanel, usePanel } from "#renderer/lib/panel.ts";
import { ChatRepository } from "./chat-repository.tsx";
import { isShownServer } from "./processes/chat-processes.ts";
import { ProcessesCard } from "./processes/processes-card.tsx";
import { SubagentsCard } from "./subagents/subagents-card.tsx";
import type { ShownSubagents } from "./subagents/use-shown-subagents.ts";

const repositoryPanel = definePanel("chat.repository");

export const useChatPanel = (
  chat: Chat,
  processes: ReadonlyArray<AgentProcess>,
  shownSubagents: ShownSubagents,
) => {
  const { id, projectId, workingProjectId } = chat;
  const repositoryCard = usePanel(repositoryPanel);
  const { data: repository, isFetched, isFetching } = useOnlyRepository(workingProjectId ?? projectId);
  const hasCards = repository || processes.some(isShownServer) || shownSubagents.subagents.length > 0;

  const panel =
    workingProjectId !== null && isFetched && hasCards ? (
      <InspectorCards>
        {repository ? (
          <PanelCard title="Repository" {...repositoryCard}>
            <ChatRepository chat={chat} workingProjectId={workingProjectId} repository={repository} />
          </PanelCard>
        ) : null}
        <ProcessesCard chatId={id} processes={processes} />
        <SubagentsCard {...shownSubagents} />
      </InspectorCards>
    ) : null;

  return { panel, isRepositoryFetching: isFetching };
};
