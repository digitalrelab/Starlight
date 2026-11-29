import { PanelCard } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { CARD_BODY, InspectorCards } from "#renderer/features/inspector/cards.tsx";
import { RepositorySummary } from "#renderer/features/repositories/repository-summary.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { definePanel, usePanel } from "#renderer/lib/panel.ts";

const repositoryPanel = definePanel("chat.repository");

export const ChatPanel = ({ workspaceId }: { readonly workspaceId: string }) => {
  const { queries } = useStarlight();
  const panel = usePanel(repositoryPanel);
  const { data: repositories = [] } = useQuery(queries.repositories(workspaceId));
  const [only, ...others] = repositories;

  return only && others.length === 0 ? (
    <aside aria-label="Chat details" className="my-2 mr-2 flex w-72 shrink-0 flex-col max-lg:hidden">
      <InspectorCards>
        <PanelCard title="Repository" {...panel}>
          <div className={CARD_BODY}>
            <RepositorySummary projectId={workspaceId} repository={only} />
          </div>
        </PanelCard>
      </InspectorCards>
    </aside>
  ) : null;
};
