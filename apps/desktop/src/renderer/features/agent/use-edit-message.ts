import { imagesIn, type RemovableMessage } from "@starlight/client";
import { type UseMutationOptions, useMutation } from "@tanstack/react-query";
import { chatDraft } from "./chat-drafts.ts";
import { useReadChatImage } from "./chat-image.ts";
import { deleteDraftImages, saveDraftImages } from "./draft-images.ts";
import { toDraftText } from "./image-references.ts";
import { textOf } from "./message-text.ts";

export interface ReturnedMessage {
  readonly text: string;
  readonly imageIds: ReadonlyArray<string>;
}

export const useEditMessage = (
  chatId: string,
  removal: Pick<UseMutationOptions<boolean, Error, RemovableMessage>, "mutationFn">,
  onEdit: (returned: ReturnedMessage) => void,
) => {
  const readImage = useReadChatImage(chatId);
  return useMutation({
    ...removal,
    onMutate: async ({ parts }: RemovableMessage) =>
      saveDraftImages(
        chatDraft(chatId),
        await Promise.all(imagesIn(parts).map(({ file }) => readImage(file))),
      ),
    onSuccess: (removed, { parts }, imageIds) => {
      if (removed) onEdit({ text: toDraftText(textOf(parts), imageIds), imageIds });
      else deleteDraftImages(imageIds);
    },
    onError: (_error, _message, imageIds = []) => deleteDraftImages(imageIds),
    meta: { failure: "Couldn’t edit the message" },
  });
};
