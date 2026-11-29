import type { ChatRepository } from "@starlight/client";
import { cn, PanelCard } from "@starlight/ui";
import { CARD_BODY, InspectorCards } from "#renderer/features/inspector/cards.tsx";
import { WorkingRepository } from "#renderer/features/repositories/working-repository.tsx";
import { definePanel, usePanel } from "#renderer/lib/panel.ts";

const repositoriesPanel = definePanel("chat.repositories");

interface Props {
  readonly projectId: string;
  readonly repositories: ReadonlyArray<ChatRepository>;
}

export const ChatPanel = ({ projectId, repositories }: Props) => (
  <aside aria-label="Chat details" className="my-2 mr-2 flex w-72 shrink-0 flex-col max-lg:hidden">
    <InspectorCards>
      <PanelCard title="Repositories" {...usePanel(repositoriesPanel)}>
        <div className={cn(CARD_BODY, "flex flex-col gap-3")}>
          {repositories.map((repository) => (
            <WorkingRepository key={repository.id} projectId={projectId} repository={repository} />
          ))}
        </div>
      </PanelCard>
    </InspectorCards>
  </aside>
);
