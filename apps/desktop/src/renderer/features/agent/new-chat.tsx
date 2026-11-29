import type { Project } from "@starlight/client";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";
import { RepositoryPicker } from "#renderer/features/repositories/repository-picker.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { chatDraft, useKeepDraftChatOnLeave } from "./chat-drafts.ts";
import { draftRepositories, useDraftRepositories } from "./draft-repositories.ts";
import { ModelComposer } from "./model-composer.tsx";

interface Props {
  readonly project: Project;
  readonly draftId: string | undefined;
}

export const NewChat = ({ project, draftId }: Props) => {
  const projectId = project.id;
  const navigate = useNavigate();
  const { mutations } = useStarlight();
  const start = useMutation(mutations.startChat());
  const [id] = useState(() => draftId ?? crypto.randomUUID());
  useKeepDraftChatOnLeave(id, projectId);
  const repositories = useDraftRepositories(id, project);

  return (
    <ModelComposer
      projectId={projectId}
      draft={chatDraft(id)}
      placeholder="Ask Starlight…"
      context={
        <RepositoryPicker projectId={projectId} value={repositories} onChange={draftRepositories(id).set} />
      }
      onSubmit={(text, model) =>
        start.mutateAsync({ projectId, text, model, repositories }).then((chat) => navigate(chatLink(chat)))
      }
    />
  );
};
