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
      <ScrollArea className="flex-1">
        <div className="chat-column flex flex-col gap-16 pt-16 pb-6">
          <h1 className="text-center text-2xl font-medium text-balance wrap-anywhere text-default">
            What do you want to work on in {project.name}?
          </h1>
          <NewChat key={draftId} projectId={project.id} draftId={draftId} />
        </div>
      </ScrollArea>
    </FileDropZone>
  </>
);
