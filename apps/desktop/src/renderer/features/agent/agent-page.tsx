import type { Project } from "@starlight/client";
import { ScrollArea } from "@starlight/ui";
import { PageHeader } from "#renderer/features/shell/page-header.tsx";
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
    <ScrollArea className="flex-1">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-6 pt-16 pb-6">
        <h1 className="text-center text-2xl font-medium text-balance wrap-anywhere text-default">
          What do you want to work on in {project.name}?
        </h1>
        <NewChat key={draftId} projectId={project.id} draftId={draftId} />
      </div>
    </ScrollArea>
  </>
);
