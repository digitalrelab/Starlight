import type { Project } from "@starlight/client";
import { useStore } from "@starlight/store";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { chatLink, newChatLink } from "#renderer/features/navigation/chat-links.ts";
import { CopyNotice } from "#renderer/features/worktrees/copy-notice.tsx";
import { CopyPicker } from "#renderer/features/worktrees/copy-picker.tsx";
import { useCopyChoice } from "#renderer/features/worktrees/use-copy-choice.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { clearSentStartPick, draftStartPick, moveDraftChat, useNewChatDraft } from "./chat-drafts.ts";
import { ModelComposer } from "./model-composer.tsx";
import { NewChatHeading } from "./new-chat-heading.tsx";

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
  const sending = useStore(draft.sending);
  const choice = useCopyChoice(projectId, draftStartPick(id));

  return (
    <>
      <NewChatHeading
        project={project}
        disabled={sending}
        onMove={(next) => {
          moveDraftChat(id, next);
          void navigate({ ...newChatLink(next, id), replace: true });
        }}
      />
      <div className="relative flex flex-col gap-2">
        <ModelComposer
          projectId={projectId}
          draft={draft}
          placeholder="Ask Starlight…"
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
    </>
  );
};
