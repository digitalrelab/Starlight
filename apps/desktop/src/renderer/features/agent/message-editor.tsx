import type { AgentProcess, Chat, ChatMessage } from "@starlight/client";
import { Button } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { FileDropZone } from "#renderer/lib/file-drop.tsx";
import { discardEdit, editDraft } from "./chat-drafts.ts";
import { ModelComposer } from "./model-composer.tsx";
import { stoppingNotice } from "./processes/stopping-notice.ts";

interface Props {
  readonly chat: Chat;
  readonly message: ChatMessage;
  readonly processes: ReadonlyArray<AgentProcess>;
  readonly autoFocus: boolean;
  readonly onClose: () => void;
}

export const MessageEditor = ({ chat, message, processes, autoFocus, onClose }: Props) => {
  const { mutations } = useStarlight();
  const edit = useMutation({ ...mutations.editMessage(chat.id), onSuccess: onClose });
  const cancel = () => {
    discardEdit(chat.id);
    onClose();
  };

  return (
    <FileDropZone className="flex flex-col gap-2">
      <ModelComposer
        projectId={chat.projectId}
        chat={chat}
        draft={editDraft(chat.id)}
        placeholder="Edit message…"
        autoFocus={autoFocus}
        keepsDraft
        onCancel={cancel}
        onSubmit={(prompt, model) => edit.mutateAsync({ messageId: message.id, prompt, model })}
      />
      <div className="flex items-start justify-between gap-2">
        <p className="px-chat-gutter py-1.5 text-sm text-subtle">
          {`Sending replaces this message and everything after it.${stoppingNotice(processes, message.createdAt)} Files and other changes stay as they are.`}
        </p>
        <Button disabled={edit.isPending} onClick={cancel}>
          Cancel
        </Button>
      </div>
    </FileDropZone>
  );
};
