import type { Project } from "@starlight/client";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";
import { CopyNotice } from "#renderer/features/worktrees/copy-notice.tsx";
import { CopyPicker } from "#renderer/features/worktrees/copy-picker.tsx";
import { useCopyChoice } from "#renderer/features/worktrees/use-copy-choice.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { clearSentStartPick, draftStartPick, useNewChatDraft } from "./chat-drafts.ts";
import { ModelComposer } from "./model-composer.tsx";
import { ProjectPicker } from "./project-picker.tsx";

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
  const draft = useNewChatDraft(id, projectId);
  const choice = useCopyChoice(projectId, draftStartPick(id));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-1.5">
        <ProjectPicker project={project} draft={draft} />
        <h1 className="text-center text-2xl font-medium text-balance text-default">
          What do you want to work on?
        </h1>
      </div>
      <div className="relative flex flex-col gap-2">
        <ModelComposer
          projectId={projectId}
          draft={draft}
          placeholder="Ask Starlight, or type @ to mention files, folders or chats…"
          noticeSide="bottom"
          actions={<CopyPicker choice={choice} />}
          onSubmit={async (prompt, model) => {
            const base = await choice.resolveBase();
            const chat = await start.mutateAsync({ projectId, prompt, model, base });
            await navigate(chatLink(chat));
            clearSentStartPick(draft);
          }}
        />
        <CopyNotice choice={choice} />
      </div>
    </div>
  );
};
