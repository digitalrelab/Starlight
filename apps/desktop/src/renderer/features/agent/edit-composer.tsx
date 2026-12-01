import type { AgentProcess, Chat, ChatMessage } from "@starlight/client";
import { Tooltip } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import type { Ref } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { discardEdit, editDraft } from "./chat-drafts.ts";
import type { ComposerHandle } from "./composer.tsx";
import { ModelComposer } from "./model-composer.tsx";
import { stoppingNotice } from "./processes/stopping-notice.ts";

const UNCHANGED = "Files and other changes stay as they are.";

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
  const notice = `Replaces this message and everything after it.${stoppingNotice(processes, message.createdAt)}`;

  return (
    <ModelComposer
      ref={ref}
      projectId={chat.projectId}
      chat={chat}
      draft={editDraft(chat.id)}
      placeholder="Edit message…"
      keepsDraft
      actions={
        <Tooltip label={`${notice} ${UNCHANGED}`}>
          <p aria-description={UNCHANGED} className="min-w-0 flex-1 truncate pl-1 text-sm text-subtle">
            {notice}
          </p>
        </Tooltip>
      }
      onCancel={() => discardEdit(chat.id)}
      onSubmit={(prompt, model) => edit.mutateAsync({ messageId: message.id, prompt, model })}
    />
  );
};
