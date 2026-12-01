import { type Project, referenceUrl } from "@starlight/client";
import { Icon } from "@starlight/icons";
import { type CommandItem } from "@starlight/ui";
import { useNavigate } from "@tanstack/react-router";
import { useFavorites } from "#renderer/features/favorites/favorites.ts";
import { favoriteAction } from "#renderer/features/favorites/star.tsx";
import { folderNameOf } from "#renderer/features/navigation/folder-names.ts";
import { locationLink } from "#renderer/features/navigation/entry-links.ts";
import { itemKindOf, KindIcon } from "#renderer/features/files/kind-icon.tsx";
import { useShownReference } from "#renderer/features/navigation/shown-references.ts";

interface FavoriteItems {
  readonly items: ReadonlyArray<CommandItem>;
  readonly actions: ReadonlyArray<CommandItem>;
}

export const useFavoriteItems = (
  project: Project | undefined,
  chats: ReadonlyArray<CommandItem>,
): FavoriteItems => {
  const navigate = useNavigate();
  const { favorites } = useFavorites(project?.id ?? null);
  const shown = useShownReference();
  const { isFavorite, toggle } = useFavorites(shown?.projectId ?? null);

  const items = project
    ? favorites.flatMap((favorite): ReadonlyArray<CommandItem> => {
        if (favorite._tag === "Chat") return chats.filter(({ key }) => key === favorite.id);
        if (favorite.missing) return [];
        return [
          {
            key: referenceUrl(favorite),
            label: folderNameOf(project, favorite),
            leading: <KindIcon kind={itemKindOf(favorite)} />,
            run: () => navigate(locationLink(favorite, favorite.location)),
          },
        ];
      })
    : [];
  if (!shown) return { items, actions: [] };

  const { label, icon } = favoriteAction(isFavorite(shown.target));
  return {
    items,
    actions: [
      {
        key: "favorite",
        label,
        leading: <Icon icon={icon} />,
        run: () => toggle(shown.target),
      },
    ],
  };
};
