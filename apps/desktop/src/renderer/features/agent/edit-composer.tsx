import type { Chat, ChatMessage } from "@starlight/client";
import { useMutation } from "@tanstack/react-query";
import type { Ref } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { discardEdit, editDraft } from "./chat-drafts.ts";
import type { ComposerHandle } from "./composer.tsx";
import { ModelComposer } from "./model-composer.tsx";

interface Props {
  readonly chat: Chat;
  readonly message: ChatMessage;
  readonly onSent: () => void;
  readonly ref: Ref<ComposerHandle>;
}

export const EditComposer = ({ chat, message, onSent, ref }: Props) => {
  const { mutations } = useStarlight();
  const edit = useMutation({ ...mutations.editMessage(chat.id), onSuccess: onSent });

  return (
    <ModelComposer
      ref={ref}
      projectId={chat.projectId}
      chat={chat}
      draft={editDraft(chat.id)}
      placeholder="Edit message…"
      keepsDraft
      onCancel={() => discardEdit(chat.id)}
      onSubmit={(prompt, model) => edit.mutateAsync({ messageId: message.id, prompt, model })}
    />
  );
};
