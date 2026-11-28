import { referenceUrl } from "@starlight/client";
import type { CommandItem } from "@starlight/ui";
import { useNavigate } from "@tanstack/react-router";
import { useFavorites } from "#renderer/features/favorites/favorites.ts";
import { favoriteLabel, Star } from "#renderer/features/favorites/star.tsx";
import { projectEntryLink } from "#renderer/features/files/entry-link.ts";
import { itemKindOf, KindIcon } from "#renderer/features/files/kind-icon.tsx";
import { useShownReference } from "#renderer/features/references/shown-references.ts";

interface FavoriteItems {
  readonly items: ReadonlyArray<CommandItem>;
  readonly actions: ReadonlyArray<CommandItem>;
}

export const useFavoriteItems = (
  projectId: string | null,
  chats: ReadonlyArray<CommandItem>,
): FavoriteItems => {
  const navigate = useNavigate();
  const { favorites, isFavorite, toggle } = useFavorites(projectId);
  const shown = useShownReference();
  if (projectId === null) return { items: [], actions: [] };

  const items = favorites.flatMap((favorite): ReadonlyArray<CommandItem> => {
    if (favorite._tag === "Chat") return chats.filter(({ key }) => key === favorite.id);
    if (favorite.missing) return [];
    return [
      {
        key: referenceUrl(favorite),
        label: favorite.name,
        leading: <KindIcon kind={itemKindOf(favorite)} />,
        run: () => navigate(projectEntryLink(projectId, favorite.ref, favorite)),
      },
    ];
  });
  if (!shown) return { items, actions: [] };

  const starred = isFavorite(shown);
  return {
    items,
    actions: [
      {
        key: "favorite",
        label: favoriteLabel(starred),
        leading: <Star starred={starred} />,
        run: () => toggle(shown),
      },
    ],
  };
};
