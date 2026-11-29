import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";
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

  return (
    <ModelComposer
      projectId={projectId}
      draft={chatDraft(id)}
      placeholder="Ask Starlight…"
      onSubmit={(text, model) =>
        start.mutateAsync({ projectId, text, model }).then((chat) => navigate(chatLink(chat)))
      }
    />
  );
};
