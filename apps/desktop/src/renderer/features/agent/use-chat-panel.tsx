import type { AgentProcess, Chat } from "@starlight/client";
import { PanelCard, PanelCardContent } from "@starlight/ui";
import { InspectorCards } from "#renderer/features/inspector/cards.tsx";
import { RepositorySummary } from "#renderer/features/repositories/repository-summary.tsx";
import { useOnlyRepository } from "#renderer/features/repositories/use-only-repository.ts";
import { definePanel, usePanel } from "#renderer/lib/panel.ts";
import { ServerList } from "./processes/server-list.tsx";

const processesPanel = definePanel("chat.processes");
const repositoryPanel = definePanel("chat.repository");

export const useChatPanel = (
  { id, projectId, workingProjectId }: Chat,
  servers: ReadonlyArray<AgentProcess>,
) => {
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
          <PanelCardContent>
            <RepositorySummary projectId={workingProjectId} repository={repository} />
          </PanelCardContent>
        </PanelCard>
      ) : null}
    </InspectorCards>
  ) : null;
};
