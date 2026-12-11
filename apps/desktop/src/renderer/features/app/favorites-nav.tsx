import { entryReference, type Favorite, type Project, referenceUrl } from "@starlight/client";
import { ChatBubbleIcon } from "@starlight/icons";
import { Menu, NavItem, NavSection } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { ChatItem } from "#renderer/features/agent/chat-list/chat-item.tsx";
import { folderNameOf } from "#renderer/features/navigation/folder-names.ts";
import { locationLink, revealLink } from "#renderer/features/navigation/entry-links.ts";
import { OpenMenuItems } from "#renderer/features/navigation/open-menu-items.tsx";
import { itemKindOf, KindIcon } from "#renderer/features/files/kind-icon.tsx";
import { AskAgentMenuItem } from "#renderer/features/entry-actions/ask-agent.tsx";
import { SystemMenuItems } from "#renderer/features/entry-actions/system-menu-items.tsx";
import { FavoriteMenuItem } from "#renderer/features/favorites/favorite-controls.tsx";
import { useBrowsedFavorite, useFavorites } from "#renderer/features/favorites/favorites.ts";
import { entryMention } from "#renderer/features/references/entry-mention.ts";
import { MISSING } from "#renderer/features/references/use-reference.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { NavLink } from "./nav-link.tsx";

interface EntryItemProps {
  readonly project: Project;
  readonly favorite: Extract<Favorite, { readonly _tag: "Entry" }>;
  readonly current: boolean;
}

const EntryItem = ({ project, favorite, current }: EntryItemProps) => {
  const { ref, location, relativePath, missing } = favorite;
  const link = locationLink(favorite, location);
  const destination = missing
    ? {
        "aria-disabled": true,
        "aria-description": MISSING,
        "data-tooltip": MISSING,
        className: "opacity-50",
      }
    : { render: <NavLink {...link} current={current} /> };
  const favoriteItem = <FavoriteMenuItem projectId={project.id} target={entryReference(ref)} />;
  return (
    <NavItem
      icon={<KindIcon kind={itemKindOf(favorite)} />}
      menu={{
        label: "Favorite actions",
        items: missing ? (
          favoriteItem
        ) : (
          <OpenMenuItems
            open={link}
            folder={favorite.kind === "file" ? revealLink(ref, location) : undefined}
          >
            {favoriteItem}
            <AskAgentMenuItem
              projectId={project.id}
              readMentions={() => [entryMention(favorite, relativePath)]}
            />
            <Menu.Separator />
            <SystemMenuItems target={favorite} />
          </OpenMenuItems>
        ),
      }}
      {...destination}
    >
      {folderNameOf(project, favorite)}
    </NavItem>
  );
};

export const FavoritesNav = ({ project }: { readonly project: Project }) => {
  const projectId = project.id;
  const { queries, subscriptions } = useStarlight();
  useEffect(() => subscriptions.favorites(projectId), [subscriptions, projectId]);
  const { favorites } = useFavorites(projectId);
  const { data: chats } = useSuspenseQuery(queries.chats());
  const browsed = useBrowsedFavorite(projectId);
  const current = browsed && referenceUrl(browsed);

  const items = favorites.flatMap((favorite) => {
    const key = referenceUrl(favorite);
    return favorite._tag === "Entry"
      ? [<EntryItem key={key} project={project} favorite={favorite} current={key === current} />]
      : chats
          .filter(({ id }) => id === favorite.id)
          .map((chat) => <ChatItem key={key} chat={chat} idleIcon={ChatBubbleIcon} />);
  });

  return items.length > 0 ? <NavSection title="Favorites">{items}</NavSection> : null;
};
