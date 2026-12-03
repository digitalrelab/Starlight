import type { Project } from "@starlight/client";
import { FolderIcon } from "@starlight/icons";
import { NavItem } from "@starlight/ui";
import { SystemMenuItems } from "#renderer/features/entry-actions/system-menu-items.tsx";
import { useBrowsedFavorite } from "#renderer/features/favorites/favorites.ts";
import { useLastDirectory } from "#renderer/features/projects/project-memory.ts";
import { useBrowsedDirectory } from "#renderer/features/navigation/shown-references.ts";
import { directoryLink } from "#renderer/features/navigation/entry-links.ts";
import { NavLink } from "./nav-link.tsx";

export const FilesNavItem = ({ project }: { readonly project: Project }) => {
  const directory = useLastDirectory(project.id);
  const browsing = useBrowsedDirectory() !== undefined;
  const onFavorite = useBrowsedFavorite(project.id) !== undefined;
  return (
    <NavItem
      icon={FolderIcon}
      menu={{
        label: "Project folder actions",
        items: (
          <SystemMenuItems
            target={{ ref: project.folder.ref, kind: "directory", relativePath: project.folder.name }}
          />
        ),
      }}
      render={<NavLink {...directoryLink(project.id, directory)} current={browsing && !onFavorite} />}
    >
      Files
    </NavItem>
  );
};
