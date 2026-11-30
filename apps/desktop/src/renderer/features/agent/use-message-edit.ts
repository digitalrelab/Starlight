import type { ChatMessage } from "@starlight/client";
import { useStore } from "@starlight/store";
import { useMutation } from "@tanstack/react-query";
import { useEffect } from "react";
import { changeDraftLater, discardEdit, editDraft, editedMessageId } from "./chat-drafts.ts";
import { useCopyToDraft } from "./use-copy-to-draft.ts";

export const useMessageEdit = (chatId: string, messages: ReadonlyArray<ChatMessage>) => {
  const copyToDraft = useCopyToDraft(chatId);
  const editedId = useStore(editedMessageId(chatId));
  const message = messages.find(({ id }) => id === editedId);
  const isGone = editedId !== "" && !message;

  useEffect(() => {
    if (isGone) discardEdit(chatId);
  }, [isGone, chatId]);

  const { mutate: start, isPending: starting } = useMutation({
    mutationFn: async ({ id, parts }: ChatMessage) => {
      const draft = editDraft(chatId);
      const changeLater = changeDraftLater(draft);
      const { text, imageIds } = await copyToDraft(parts, draft);
      changeLater(imageIds, () => {
        draft.text.set(text);
        draft.images.set(imageIds);
        editedMessageId(chatId).set(id);
      });
    },
    meta: { failure: "Couldn’t edit the message" },
  });

  return { message, starting, start };
};
