import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";
import { CopyNotice } from "#renderer/features/worktrees/copy-notice.tsx";
import { CopyPicker } from "#renderer/features/worktrees/copy-picker.tsx";
import { useCopyChoice } from "#renderer/features/worktrees/use-copy-choice.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { chatDraft, useKeepDraftChatOnLeave } from "./chat-drafts.ts";
import { ModelComposer } from "./model-composer.tsx";

interface Props {
  readonly projectId: string;
  readonly draftId: string | undefined;
}

export const NewChat = ({ projectId, draftId }: Props) => {
  const navigate = useNavigate();
  const { mutations } = useStarlight();
  const start = useMutation(mutations.startChat());
  const [id] = useState(() => draftId ?? crypto.randomUUID());
  useKeepDraftChatOnLeave(id, projectId);
  const choice = useCopyChoice(projectId);
  const copying = start.isPending && start.variables.base !== null;

  return (
    <div className="flex flex-col gap-2">
      <ModelComposer
        projectId={projectId}
        draft={chatDraft(id)}
        placeholder="Ask Starlight…"
        actions={<CopyPicker choice={choice} />}
        onSubmit={async (text, model) => {
          const base = await choice.resolveBase();
          const chat = await start.mutateAsync({ projectId, text, model, base });
          await navigate(chatLink(chat));
        }}
      />
      {copying ? (
        <p role="status" className="text-sm text-subtle">
          Making a separate copy…
        </p>
      ) : (
        <CopyNotice choice={choice} />
      )}
    </div>
  );
};
