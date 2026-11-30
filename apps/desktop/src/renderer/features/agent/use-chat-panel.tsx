import type { AgentProcess, Chat } from "@starlight/client";
import { PanelCard } from "@starlight/ui";
import { CARD_BODY, InspectorCards } from "#renderer/features/inspector/cards.tsx";
import { RepositorySummary } from "#renderer/features/repositories/repository-summary.tsx";
import { useOnlyRepository } from "#renderer/features/repositories/use-only-repository.ts";
import { definePanel, usePanel } from "#renderer/lib/panel.ts";
import { ProcessList } from "./processes/process-list.tsx";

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
          <div className="px-1.5 pb-1.5">
            <ProcessList chatId={id} processes={servers} />
          </div>
        </PanelCard>
      ) : null}
      {repository ? (
        <PanelCard title="Repository" {...repositoryCard}>
          <div className={CARD_BODY}>
            <RepositorySummary projectId={workingProjectId} repository={repository} />
          </div>
        </PanelCard>
      ) : null}
    </InspectorCards>
  ) : null;
};
