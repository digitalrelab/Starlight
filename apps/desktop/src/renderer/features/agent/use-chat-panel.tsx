import type { AgentProcess, Chat } from "@starlight/client";
import { PanelCard } from "@starlight/ui";
import { InspectorCards } from "#renderer/features/inspector/cards.tsx";
import { useOnlyRepository } from "#renderer/features/repositories/use-only-repository.ts";
import { definePanel, usePanel } from "#renderer/lib/panel.ts";
import { ChatRepository } from "./chat-repository.tsx";
import { isShownServer } from "./processes/chat-processes.ts";
import { ProcessesCard } from "./processes/processes-card.tsx";

const repositoryPanel = definePanel("chat.repository");

export const useChatPanel = (chat: Chat, processes: ReadonlyArray<AgentProcess>) => {
  const { id, projectId, workingProjectId } = chat;
  const repositoryCard = usePanel(repositoryPanel);
  const { data: repository, isFetched } = useOnlyRepository(workingProjectId ?? projectId);

  return workingProjectId !== null && isFetched && (repository || processes.some(isShownServer)) ? (
    <InspectorCards>
      {repository ? (
        <PanelCard title="Repository" {...repositoryCard}>
          <ChatRepository chat={chat} workingProjectId={workingProjectId} repository={repository} />
        </PanelCard>
      ) : null}
      <ProcessesCard chatId={id} processes={processes} />
    </InspectorCards>
  ) : null;
};
