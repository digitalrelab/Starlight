import { chatReference, entryReference, type Reference, referenceUrl } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useMatch, useParams } from "@tanstack/react-router";
import { useStarlight } from "#renderer/lib/context.ts";
import { toDirectory } from "./directory-search.ts";
import { useOpenedFile } from "./use-opened.ts";

export const useBrowsedDirectory = () =>
  useMatch({
    from: "/_app/p/$projectId/",
    shouldThrow: false,
    select: ({ search }) => toDirectory(search),
  });

interface ShownReference {
  readonly projectId: string;
  readonly target: Reference;
}

export const useShownReference = (): ShownReference | null => {
  const { queries } = useStarlight();
  const { projectId, chatId } = useParams({ strict: false });
  const directory = useBrowsedDirectory();
  const file = useOpenedFile();
  const { data: linked } = useQuery(queries.openedFile(file));
  if (file) {
    return linked?.location && linked.browsable
      ? { projectId: linked.location.project, target: entryReference(linked.entry.ref) }
      : null;
  }
  if (projectId === undefined) return null;
  if (chatId !== undefined) return { projectId, target: chatReference(chatId) };
  return directory ? { projectId, target: entryReference(directory) } : null;
};

export const useIsShown = (reference: Reference) => {
  const shown = useShownReference();
  return shown !== null && referenceUrl(shown.target) === referenceUrl(reference);
};
