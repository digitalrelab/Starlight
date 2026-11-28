import { Message01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { entryReference, type Favorite, referenceUrl } from "@starlight/client";
import { NavItem, NavSection } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { ChatItem } from "#renderer/features/agent/chat-list/chat-item.tsx";
import { locationLink } from "#renderer/features/navigation/entry-links.ts";
import { itemKindOf, KindIcon } from "#renderer/features/files/kind-icon.tsx";
import { FavoriteMenuItem } from "#renderer/features/favorites/favorite-controls.tsx";
import { useBrowsedFavorite, useFavorites } from "#renderer/features/favorites/favorites.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { NavLink } from "./nav-link.tsx";

interface EntryItemProps {
  readonly projectId: string;
  readonly favorite: Extract<Favorite, { readonly _tag: "Entry" }>;
  readonly current: boolean;
}

const EntryItem = ({ projectId, favorite, current }: EntryItemProps) => {
  const { ref, name, location, missing } = favorite;
  const destination = missing
    ? { "aria-disabled": true, title: "Can’t be found", className: "opacity-50" }
    : { render: <NavLink {...locationLink(favorite, location)} current={current} /> };
  return (
    <NavItem
      icon={<KindIcon kind={itemKindOf(favorite)} />}
      menu={{
        label: "Favorite actions",
        items: <FavoriteMenuItem projectId={projectId} target={entryReference(ref)} />,
      }}
      {...destination}
    >
      {name}
    </NavItem>
  );
};

export const FavoritesNav = ({ projectId }: { readonly projectId: string }) => {
  const { queries, subscriptions } = useStarlight();
  useEffect(() => subscriptions.favorites(projectId), [subscriptions, projectId]);
  const { favorites } = useFavorites(projectId);
  const { data: chats } = useSuspenseQuery(queries.chats(projectId));
  const browsed = useBrowsedFavorite(projectId);
  const current = browsed && referenceUrl(browsed);

  const items = favorites.flatMap((favorite) => {
    const key = referenceUrl(favorite);
    return favorite._tag === "Entry"
      ? [<EntryItem key={key} projectId={projectId} favorite={favorite} current={key === current} />]
      : chats
          .filter(({ id }) => id === favorite.id)
          .map((chat) => <ChatItem key={key} chat={chat} icon={Message01Icon} />);
  });

  return items.length > 0 ? <NavSection title="Favorites">{items}</NavSection> : null;
};
