import type { ChatQueue } from "@starlight/client";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { chatDraft, returnToDraft } from "./chat-drafts.ts";
import { deleteDraftImages } from "./draft-images.ts";
import { useCopyToDraft } from "./use-copy-to-draft.ts";

export const useQueuedEdit = (chatId: string, queued: ChatQueue["messages"], onEdit: () => void) => {
  const { mutations } = useStarlight();
  const copyToDraft = useCopyToDraft(chatId);
  const draft = chatDraft(chatId);
  const { mutate, isPending } = useMutation({
    ...mutations.removeQueuedMessage(chatId),
    onMutate: (id) => {
      const message = queued.find((candidate) => candidate.id === id);
      if (!message) throw new Error("The message is no longer queued");
      return copyToDraft(message.parts, draft);
    },
    onSuccess: (removed, _, { text, imageIds }) => {
      if (!removed) {
        deleteDraftImages(imageIds);
        return;
      }
      returnToDraft(draft, text, imageIds);
      onEdit();
    },
    onError: (_error, _id, copied) => deleteDraftImages(copied?.imageIds ?? []),
    meta: { failure: "Couldn’t edit the message" },
  });
  const last = queued.findLast(({ steering }) => !steering);
  return {
    edit: mutate,
    editLast: last && !isPending ? () => mutate(last.id) : undefined,
  };
};
