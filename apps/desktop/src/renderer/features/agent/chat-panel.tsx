import type { AgentProcess } from "@starlight/client";
import { PanelCard } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { CARD_BODY, InspectorCards } from "#renderer/features/inspector/cards.tsx";
import { RepositorySummary } from "#renderer/features/repositories/repository-summary.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { definePanel, usePanel } from "#renderer/lib/panel.ts";
import { ProcessList } from "./processes/process-list.tsx";

const processesPanel = definePanel("chat.processes");
const repositoryPanel = definePanel("chat.repository");

interface Props {
  readonly chatId: string;
  readonly projectId: string;
  readonly processes: ReadonlyArray<AgentProcess>;
}

export const ChatPanel = ({ chatId, projectId, processes }: Props) => {
  const { queries } = useStarlight();
  const processesCard = usePanel(processesPanel);
  const repositoryCard = usePanel(repositoryPanel);
  const { data: repositories = [] } = useQuery(queries.repositories(projectId));
  const [first, ...others] = repositories;
  const only = others.length === 0 ? first : undefined;

  return only || processes.length > 0 ? (
    <aside aria-label="Chat details" className="my-2 mr-2 hidden w-72 shrink-0 flex-col @4xl/chat:flex">
      <InspectorCards>
        {processes.length > 0 ? (
          <PanelCard title="Processes" {...processesCard}>
            <div className={CARD_BODY}>
              <ProcessList chatId={chatId} processes={processes} />
            </div>
          </PanelCard>
        ) : null}
        {only ? (
          <PanelCard title="Repository" {...repositoryCard}>
            <div className={CARD_BODY}>
              <RepositorySummary projectId={projectId} repository={only} />
            </div>
          </PanelCard>
        ) : null}
      </InspectorCards>
    </aside>
  ) : null;
};
