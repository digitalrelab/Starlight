import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { RepositoryPicker } from "#renderer/features/repositories/repository-picker.tsx";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";
import { ProjectPicker } from "#renderer/features/projects/project-picker.tsx";
import { useCurrentProject } from "#renderer/features/projects/use-current-project.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { draftAccess, useDraftAccess } from "./access.ts";
import { AccessPicker } from "./access-picker.tsx";
import { chatDraft, findDraftChat, useKeepDraftChatOnLeave } from "./chat-drafts.ts";
import { draftRepositories, useDraftRepositories } from "./draft-repositories.ts";
import { ModelComposer } from "./model-composer.tsx";

export const NewChat = ({ draftId }: { readonly draftId: string | undefined }) => {
  const navigate = useNavigate();
  const { queries, mutations } = useStarlight();
  const { data: projects } = useSuspenseQuery(queries.projects());
  const start = useMutation(mutations.startChat());
  const current = useCurrentProject();
  const [id] = useState(() => draftId ?? crypto.randomUUID());
  const [picked, setPicked] = useState(() => {
    const draft = findDraftChat(id);
    return draft ? draft.projectId : current?.id;
  });
  const project = projects.find((one) => one.id === picked) ?? null;
  const projectId = project?.id ?? null;
  useKeepDraftChatOnLeave(id, projectId);
  const repositories = useDraftRepositories(id, project);
  const chosenAccess = useDraftAccess(id);
  const access = projectId === null ? "read" : chosenAccess;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.scrollIntoView({ block: "nearest" });
  }, []);

  const changeProject = (next: string | null) => {
    if (next === projectId) return;
    draftRepositories(id).set(null);
    draftAccess(id).set("default");
    setPicked(next);
  };

  return (
    <div ref={box} className="flex scroll-my-6 flex-col gap-2">
      <ModelComposer
        key={projectId}
        projectId={projectId}
        draft={chatDraft(id)}
        placeholder="Ask Starlight…"
        context={
          <>
            <ProjectPicker
              projects={projects}
              value={project}
              onChange={changeProject}
              disabled={start.isPending}
            />
            {projectId === null ? null : (
              <>
                <AccessPicker value={access} onChange={draftAccess(id).set} />
                <RepositoryPicker
                  projectId={projectId}
                  value={repositories}
                  onChange={draftRepositories(id).set}
                />
              </>
            )}
          </>
        }
        onSubmit={(text, model) =>
          start
            .mutateAsync({ projectId, text, model, access, repositories })
            .then((chat) => navigate(chatLink(chat)))
        }
      />
      {project === null && projects.length > 0 ? (
        <p className="px-1 text-sm text-subtle">The agent can’t use your project files in this chat.</p>
      ) : null}
    </div>
  );
};
