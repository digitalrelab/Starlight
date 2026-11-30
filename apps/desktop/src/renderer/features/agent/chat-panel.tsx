import { PanelCard } from "@starlight/ui";
import { CARD_BODY, InspectorCards } from "#renderer/features/inspector/cards.tsx";
import { RepositorySummary } from "#renderer/features/repositories/repository-summary.tsx";
import { useOnlyRepository } from "#renderer/features/repositories/use-only-repository.ts";
import { definePanel, usePanel } from "#renderer/lib/panel.ts";

const repositoryPanel = definePanel("chat.repository");

export const ChatPanel = ({ projectId }: { readonly projectId: string }) => {
  const panel = usePanel(repositoryPanel);
  const { data: repository } = useOnlyRepository(projectId);

  return repository ? (
    <aside aria-label="Chat details" className="my-2 mr-2 hidden w-72 shrink-0 flex-col @4xl/chat:flex">
      <InspectorCards>
        <PanelCard title="Repository" {...panel}>
          <div className={CARD_BODY}>
            <RepositorySummary projectId={projectId} repository={repository} />
          </div>
        </PanelCard>
      </InspectorCards>
    </aside>
  ) : null;
};
