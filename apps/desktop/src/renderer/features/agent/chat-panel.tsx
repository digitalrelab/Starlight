import { PanelCard } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { InspectorCards } from "#renderer/features/inspector/cards.tsx";
import type { ChangesItem } from "#renderer/features/navigation/changes-search.ts";
import { RepositorySummary } from "#renderer/features/repositories/repository-summary.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { definePanel, usePanel } from "#renderer/lib/panel.ts";

const repositoryPanel = definePanel("chat.repository");

interface Props {
  readonly projectId: string;
  readonly onViewChanges: (changes: ChangesItem) => void;
}

export const ChatPanel = ({ projectId, onViewChanges }: Props) => {
  const { queries } = useStarlight();
  const panel = usePanel(repositoryPanel);
  const { data: repositories = [] } = useQuery(queries.repositories(projectId));
  const [only, ...others] = repositories;

  return only && others.length === 0 ? (
    <aside aria-label="Chat details" className="my-2 mr-2 hidden w-72 shrink-0 flex-col @4xl/chat:flex">
      <InspectorCards>
        <PanelCard title={only.name} {...panel}>
          <RepositorySummary
            projectId={projectId}
            repository={only}
            onViewChanges={() => onViewChanges({ directory: only.folder })}
          />
        </PanelCard>
      </InspectorCards>
    </aside>
  ) : null;
};
