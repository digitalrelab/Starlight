import { type Favorite, type Reference, referenceUrl } from "@starlight/client";
import { toasts } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useBrowsedReferences } from "#renderer/features/navigation/shown-references.ts";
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
    onError: (error) =>
      toasts.add({ title: "Couldn’t update favorites", description: error.message, priority: "high" }),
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
  return useBrowsedReferences()?.find(isFavorite);
};
