import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";
import { ProjectPicker } from "#renderer/features/projects/project-picker.tsx";
import { useScope } from "#renderer/features/projects/use-scope.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { chatDraft, findDraftChat, useKeepDraftChatOnLeave } from "./chat-drafts.ts";
import { ModelComposer } from "./model-composer.tsx";

export const NewChat = ({ draftId }: { readonly draftId: string | undefined }) => {
  const navigate = useNavigate();
  const { queries, mutations } = useStarlight();
  const { data: projects } = useSuspenseQuery(queries.projects());
  const start = useMutation(mutations.startChat());
  const scope = useScope();
  const [id] = useState(() => draftId ?? crypto.randomUUID());
  const [picked, setPicked] = useState(() => findDraftChat(id)?.projectId);
  const projectId = picked === undefined ? scope.projectId : picked;
  const project = projects.find((candidate) => candidate.id === projectId) ?? null;
  const startIn = project?.id ?? null;
  useKeepDraftChatOnLeave(id, startIn);

  return (
    <div className="flex flex-col gap-2">
      <ModelComposer
        key={startIn}
        projectId={startIn}
        draft={chatDraft(id)}
        placeholder="Ask Starlight…"
        context={<ProjectPicker projects={projects} value={project} onChange={setPicked} />}
        onSubmit={(text, model) =>
          start.mutateAsync({ projectId: startIn, text, model }).then((chat) => navigate(chatLink(chat)))
        }
      />
      {project === null && projects.length > 0 ? (
        <p className="px-1 text-sm text-subtle">The agent can’t use your project files in this chat.</p>
      ) : null}
    </div>
  );
};
