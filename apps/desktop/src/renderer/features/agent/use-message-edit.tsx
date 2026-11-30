import type { ChatDetail, ChatMessage } from "@starlight/client";
import { useStore } from "@starlight/store";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { changeDraftLater, discardEdit, editDraft, editedMessageId } from "./chat-drafts.ts";
import { MessageEditor } from "./message-editor.tsx";
import { useCopyToDraft } from "./use-copy-to-draft.ts";

export const useMessageEdit = (
  { chat, messages, processes }: Pick<ChatDetail, "chat" | "messages" | "processes">,
  onClose: () => void,
) => {
  const chatId = chat.id;
  const copyToDraft = useCopyToDraft(chatId);
  const editedId = useStore(editedMessageId(chatId));
  const message = messages.find(({ id }) => id === editedId);
  const isGone = editedId !== "" && !message;
  const [startedHere, setStartedHere] = useState(false);

  useEffect(() => {
    if (isGone) discardEdit(chatId);
  }, [isGone, chatId]);

  const start = useMutation({
    mutationFn: async ({ id, parts }: ChatMessage) => {
      const draft = editDraft(chatId);
      const changeLater = changeDraftLater(draft);
      const { text, imageIds } = await copyToDraft(parts, draft);
      changeLater(imageIds, () => {
        draft.text.set(text);
        draft.images.set(imageIds);
        setStartedHere(true);
        editedMessageId(chatId).set(id);
      });
    },
    meta: { failure: "Couldn’t edit the message" },
  });

  return {
    start: start.mutate,
    editing: start.isPending || editedId !== "",
    messageId: message?.id ?? null,
    editor: message ? (
      <MessageEditor
        chat={chat}
        message={message}
        processes={processes}
        autoFocus={startedHere}
        onClose={onClose}
      />
    ) : null,
  };
};

export type MessageEdit = ReturnType<typeof useMessageEdit>;
