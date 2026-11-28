import type { ChatRepository } from "@starlight/client";
import { ScrollArea } from "@starlight/ui";
import { WorkingRepository } from "#renderer/features/repositories/working-repository.tsx";

interface Props {
  readonly projectId: string;
  readonly repositories: ReadonlyArray<ChatRepository>;
}

export const ChatPanel = ({ projectId, repositories }: Props) => (
  <aside
    aria-label="Chat details"
    className="flex w-64 shrink-0 flex-col border-l border-default py-3 max-lg:hidden"
  >
    <h2 className="px-3 pb-1 text-sm text-subtle">Repositories</h2>
    <ScrollArea className="flex-1">
      {repositories.map((repository) => (
        <WorkingRepository key={repository.id} projectId={projectId} repository={repository} />
      ))}
    </ScrollArea>
  </aside>
);
