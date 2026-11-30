import type { AgentProcess, Chat, ChatMessage } from "@starlight/client";
import { Button } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import type { Ref } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { discardEdit, editDraft } from "./chat-drafts.ts";
import type { ComposerHandle } from "./composer.tsx";
import { ModelComposer } from "./model-composer.tsx";
import { stoppingNotice } from "./processes/stopping-notice.ts";

interface Props {
  readonly chat: Chat;
  readonly message: ChatMessage;
  readonly processes: ReadonlyArray<AgentProcess>;
  readonly onSent: () => void;
  readonly ref: Ref<ComposerHandle>;
}

export const EditComposer = ({ chat, message, processes, onSent, ref }: Props) => {
  const { mutations } = useStarlight();
  const edit = useMutation({ ...mutations.editMessage(chat.id), onSuccess: onSent });
  const cancel = () => discardEdit(chat.id);

  return (
    <div className="flex flex-col gap-2">
      <ModelComposer
        ref={ref}
        projectId={chat.projectId}
        chat={chat}
        draft={editDraft(chat.id)}
        placeholder="Edit message…"
        keepsDraft
        onCancel={cancel}
        onSubmit={(prompt, model) => edit.mutateAsync({ messageId: message.id, prompt, model })}
      />
      <div className="flex items-start justify-between gap-2">
        <p className="px-chat-gutter py-1.5 text-sm text-subtle">
          {`Sending replaces the highlighted message and everything after it.${stoppingNotice(processes, message.createdAt)} Files and other changes stay as they are.`}
        </p>
        <Button disabled={edit.isPending} onClick={cancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
};
