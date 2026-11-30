import { useParams, useSearch } from "@tanstack/react-router";

export const useOpenChatOrDraftId = () => {
  const { chatId } = useParams({ strict: false });
  const draft = useSearch({ strict: false, select: (search) => search.draft });
  return chatId ?? draft;
};
