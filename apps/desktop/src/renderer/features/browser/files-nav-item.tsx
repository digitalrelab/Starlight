import { Folder01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { NavItem } from "@starlight/ui";
import { useBrowsedFavorite } from "#renderer/features/favorites/favorites.ts";
import { useLastDirectory } from "#renderer/features/projects/project-memory.ts";
import { useBrowsedReferences } from "#renderer/features/references/shown-references.ts";
import { NavLink } from "#renderer/features/shell/nav-link.tsx";
import { directoryLink } from "./directory-search.ts";

export const FilesNavItem = ({ projectId }: { readonly projectId: string }) => {
  const directory = useLastDirectory(projectId);
  const browsing = useBrowsedReferences() !== undefined;
  const onFavorite = useBrowsedFavorite(projectId) !== undefined;
  return (
    <NavItem
      icon={Folder01Icon}
      render={<NavLink {...directoryLink(projectId, directory)} current={browsing && !onFavorite} />}
    >
      Files
    </NavItem>
  );
};
