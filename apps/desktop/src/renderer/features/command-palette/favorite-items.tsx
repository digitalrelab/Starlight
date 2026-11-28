import { referenceUrl } from "@starlight/client";
import { type CommandItem, Icon } from "@starlight/ui";
import { useNavigate } from "@tanstack/react-router";
import { useFavorites } from "#renderer/features/favorites/favorites.ts";
import { favoriteAction } from "#renderer/features/favorites/star.tsx";
import { locationLink } from "#renderer/features/navigation/entry-links.ts";
import { itemKindOf, KindIcon } from "#renderer/features/files/kind-icon.tsx";
import { useShownReference } from "#renderer/features/navigation/shown-references.ts";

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
        run: () => navigate(locationLink(favorite, favorite.location)),
      },
    ];
  });
  if (!shown) return { items, actions: [] };

  const { label, icon } = favoriteAction(isFavorite(shown));
  return {
    items,
    actions: [
      {
        key: "favorite",
        label,
        leading: <Icon icon={icon} />,
        run: () => toggle(shown),
      },
    ],
  };
};
