import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";
import { useModelChoice } from "#renderer/features/providers/model-choice.ts";
import { CopyNotice } from "#renderer/features/worktrees/copy-notice.tsx";
import { CopyPicker } from "#renderer/features/worktrees/copy-picker.tsx";
import { useCopyChoice } from "#renderer/features/worktrees/use-copy-choice.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { useNewChatDraft } from "./chat-drafts.ts";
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
  const draft = useNewChatDraft(id, projectId);
  const models = useModelChoice();
  const choice = useCopyChoice(projectId);

  return (
    <div className="flex flex-col gap-2">
      <ModelComposer
        projectId={projectId}
        models={models}
        draft={draft}
        placeholder="Ask Starlight…"
        actions={<CopyPicker choice={choice} />}
        onSubmit={async (prompt, model) => {
          const base = await choice.resolveBase();
          const chat = await start.mutateAsync({ projectId, prompt, model, base });
          await navigate(chatLink(chat));
        }}
      />
      <CopyNotice choice={choice} />
    </div>
  );
};
