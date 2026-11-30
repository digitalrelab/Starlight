import type { AgentProcess, Chat } from "@starlight/client";
import { PanelCard } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { CARD_BODY, InspectorCards } from "#renderer/features/inspector/cards.tsx";
import { RepositorySummary } from "#renderer/features/repositories/repository-summary.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { definePanel, usePanel } from "#renderer/lib/panel.ts";
import { ProcessList } from "./processes/process-list.tsx";

const processesPanel = definePanel("chat.processes");
const repositoryPanel = definePanel("chat.repository");

export const useChatPanel = (
  { id, projectId, workingProjectId }: Chat,
  processes: ReadonlyArray<AgentProcess>,
) => {
  const { queries } = useStarlight();
  const processesCard = usePanel(processesPanel);
  const repositoryCard = usePanel(repositoryPanel);
  const { data: repositories = [] } = useQuery({
    ...queries.repositories(workingProjectId ?? projectId),
    enabled: workingProjectId !== null,
  });
  const [first, ...others] = repositories;
  const only = others.length === 0 ? first : undefined;

  return workingProjectId !== null && (only || processes.length > 0) ? (
    <InspectorCards>
      {processes.length > 0 ? (
        <PanelCard title="Processes" {...processesCard}>
          <div className={CARD_BODY}>
            <ProcessList chatId={id} processes={processes} />
          </div>
        </PanelCard>
      ) : null}
      {only ? (
        <PanelCard title="Repository" {...repositoryCard}>
          <div className={CARD_BODY}>
            <RepositorySummary projectId={workingProjectId} repository={only} />
          </div>
        </PanelCard>
      ) : null}
    </InspectorCards>
  ) : null;
};
