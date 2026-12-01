import type { Project } from "@starlight/client";
import { ScrollArea } from "@starlight/ui";
import { PageHeader } from "#renderer/features/shell/page-header.tsx";
import { FileDropZone } from "#renderer/lib/file-drop.tsx";
import { NewChat } from "./new-chat.tsx";

interface Props {
  readonly project: Project;
  readonly draftId: string | undefined;
}

export const AgentPage = ({ project, draftId }: Props) => (
  <>
    <PageHeader>
      <span className="font-medium">Agent</span>
    </PageHeader>
    <FileDropZone className="flex min-h-0 flex-1 flex-col">
      <ScrollArea className="[container-type:size] flex-1">
        <div className="chat-column flex flex-col gap-16 pt-[max(4rem,calc((100cqh-var(--spacing-new-chat))*0.43))] pb-6">
          <NewChat key={draftId} project={project} draftId={draftId} />
        </div>
      </ScrollArea>
    </FileDropZone>
  </>
);
