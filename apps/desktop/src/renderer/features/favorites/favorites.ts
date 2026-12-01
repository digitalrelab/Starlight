import { entryReference, type Favorite, type Reference, referenceUrl } from "@starlight/client";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useBrowsedDirectory } from "#renderer/features/navigation/shown-references.ts";
import { useStarlight } from "#renderer/lib/context.ts";

const NONE: ReadonlyArray<Favorite> = [];

export const useFavorites = (projectId: string | null) => {
  const { queries, mutations } = useStarlight();
  const { data: favorites = NONE } = useQuery({
    ...queries.favorites(projectId ?? ""),
    enabled: projectId !== null,
  });
  const { mutate } = useMutation({
    ...mutations.setFavorite(),
    meta: { failure: "Couldn’t update favorites" },
  });
  const urls = new Set(favorites.map(referenceUrl));
  const isFavorite = (target: Reference) => urls.has(referenceUrl(target));
  return {
    favorites,
    isFavorite,
    toggle: (target: Reference) => {
      if (projectId !== null) mutate({ projectId, target, favorite: !isFavorite(target) });
    },
  };
};

export const useBrowsedFavorite = (projectId: string) => {
  const { isFavorite } = useFavorites(projectId);
  const directory = useBrowsedDirectory();
  const browsed = directory ? entryReference(directory) : undefined;
  return browsed && isFavorite(browsed) ? browsed : undefined;
};
