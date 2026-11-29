import type { Project } from "@starlight/client";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { RepositoryPicker } from "#renderer/features/repositories/repository-picker.tsx";
import { PageHeader } from "#renderer/features/shell/page-header.tsx";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { chatDraft, useKeepDraftChatOnLeave } from "./chat-drafts.ts";
import { draftRepositories, useDraftRepositories } from "./draft-repositories.ts";
import { ModelComposer } from "./model-composer.tsx";

interface Props {
  readonly project: Project | null;
  readonly draftId: string | undefined;
}

export const NewChat = ({ project, draftId }: Props) => {
  const navigate = useNavigate();
  const { mutations } = useStarlight();
  const start = useMutation(mutations.startChat());
  const projectId = project?.id ?? null;
  const [id] = useState(() => draftId ?? crypto.randomUUID());
  useKeepDraftChatOnLeave(id, projectId);
  const repositories = useDraftRepositories(id, project);

  return (
    <>
      <PageHeader>
        <span className="font-medium">New Chat</span>
      </PageHeader>
      <div className="flex flex-1 items-center justify-center px-6">
        <h1 className="text-center text-2xl font-medium text-default">
          {project ? `What do you want to work on in ${project.name}?` : "What do you want to work on?"}
        </h1>
      </div>
      <div className="mx-auto w-full max-w-2xl px-6 pb-6">
        <ModelComposer
          projectId={projectId}
          draft={chatDraft(id)}
          placeholder="Ask Starlight…"
          context={
            projectId === null ? null : (
              <RepositoryPicker
                projectId={projectId}
                value={repositories}
                onChange={draftRepositories(id).set}
              />
            )
          }
          onSubmit={(message, model) =>
            start
              .mutateAsync({ projectId, text: message, model, repositories })
              .then((chat) => navigate(chatLink(chat)))
          }
        />
      </div>
    </>
  );
};
