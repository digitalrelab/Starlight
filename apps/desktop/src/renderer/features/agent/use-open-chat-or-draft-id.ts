import { useParams, useSearch } from "@tanstack/react-router";

export const useOpenChatOrDraftId = () => {
  const { chatId } = useParams({ strict: false });
  const draftId = useSearch({ strict: false, select: ({ draft }) => draft });
  return chatId ?? draftId;
};
