import { chatReference, entryReference } from "@starlight/client";
import { useMatch, useParams } from "@tanstack/react-router";
import { toDirectory, toFile } from "#renderer/features/browser/directory-search.ts";

export const useBrowsedReferences = () => {
  const search = useMatch({
    from: "/_app/p/$projectId/",
    shouldThrow: false,
    select: (match) => match.search,
  });
  return search && [toFile(search), toDirectory(search)].filter((ref) => ref !== null).map(entryReference);
};

export const useShownReference = () => {
  const { chatId } = useParams({ strict: false });
  const browsed = useBrowsedReferences();
  return chatId === undefined ? browsed?.[0] : chatReference(chatId);
};
