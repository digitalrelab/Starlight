import type { AgentProcess, Chat } from "@starlight/client";
import { PanelCard } from "@starlight/ui";
import { InspectorCards } from "#renderer/features/inspector/cards.tsx";
import { useOnlyRepository } from "#renderer/features/repositories/use-only-repository.ts";
import { definePanel, usePanel } from "#renderer/lib/panel.ts";
import { ChatRepository } from "./chat-repository.tsx";
import { ServerList } from "./processes/server-list.tsx";

const processesPanel = definePanel("chat.processes");
const repositoryPanel = definePanel("chat.repository");

export const useChatPanel = (chat: Chat, servers: ReadonlyArray<AgentProcess>) => {
  const { id, projectId, workingProjectId } = chat;
  const processesCard = usePanel(processesPanel);
  const repositoryCard = usePanel(repositoryPanel);
  const { data: repository } = useOnlyRepository(workingProjectId ?? projectId);

  return workingProjectId !== null && (repository || servers.length > 0) ? (
    <InspectorCards>
      {servers.length > 0 ? (
        <PanelCard title="Processes" {...processesCard}>
          <ServerList chatId={id} servers={servers} />
        </PanelCard>
      ) : null}
      {repository ? (
        <PanelCard title="Repository" {...repositoryCard}>
          <ChatRepository chat={chat} workingProjectId={workingProjectId} repository={repository} />
        </PanelCard>
      ) : null}
    </InspectorCards>
  ) : null;
};
