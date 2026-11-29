import type { Project } from "@starlight/client";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { RepositoryPicker } from "#renderer/features/repositories/repository-picker.tsx";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";
import { ProjectPicker } from "#renderer/features/projects/project-picker.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { chatDraft, findDraftChat, useKeepDraftChatOnLeave } from "./chat-drafts.ts";
import { draftRepositories, useDraftRepositories } from "./draft-repositories.ts";
import { ModelComposer } from "./model-composer.tsx";

interface Props {
  readonly draftId: string | undefined;
  readonly current: Project;
}

export const NewChat = ({ draftId, current }: Props) => {
  const navigate = useNavigate();
  const { queries, mutations } = useStarlight();
  const { data: projects } = useSuspenseQuery(queries.projects());
  const start = useMutation(mutations.startChat());
  const [id] = useState(() => draftId ?? crypto.randomUUID());
  const [picked, setPicked] = useState(() => findDraftChat(id)?.projectId ?? current.id);
  const project = projects.find((one) => one.id === picked) ?? current;
  const projectId = project.id;
  useKeepDraftChatOnLeave(id, projectId);
  const repositories = useDraftRepositories(id, project);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.scrollIntoView({ block: "nearest" });
  }, []);

  const changeProject = (next: string) => {
    if (next === projectId) return;
    draftRepositories(id).set(null);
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
            <RepositoryPicker
              projectId={projectId}
              value={repositories}
              onChange={draftRepositories(id).set}
            />
          </>
        }
        onSubmit={(text, model) =>
          start.mutateAsync({ projectId, text, model, repositories }).then((chat) => navigate(chatLink(chat)))
        }
      />
    </div>
  );
};
