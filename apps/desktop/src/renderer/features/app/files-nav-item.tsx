import type { Project } from "@starlight/client";
import { FolderIcon } from "@starlight/icons";
import { NavItem } from "@starlight/ui";
import { SystemMenuItems } from "#renderer/features/entry-actions/system-menu-items.tsx";
import { useBrowsedFavorite } from "#renderer/features/favorites/favorites.ts";
import { useLastDirectory } from "#renderer/features/projects/project-memory.ts";
import { useBrowsedDirectory } from "#renderer/features/navigation/shown-references.ts";
import { directoryLink } from "#renderer/features/navigation/entry-links.ts";
import { OpenMenuItems } from "#renderer/features/navigation/open-menu-items.tsx";
import { NavLink } from "./nav-link.tsx";

export const FilesNavItem = ({ project }: { readonly project: Project }) => {
  const directory = useLastDirectory(project.id);
  const browsing = useBrowsedDirectory() !== undefined;
  const onFavorite = useBrowsedFavorite(project.id) !== undefined;
  const link = directoryLink(project.id, directory);
  return (
    <NavItem
      icon={FolderIcon}
      menu={{
        label: "Project folder actions",
        items: (
          <OpenMenuItems open={link}>
            <SystemMenuItems targets={[{ ref: project.folder.ref, kind: "directory", relativePath: null }]} />
          </OpenMenuItems>
        ),
      }}
      render={<NavLink {...link} current={browsing && !onFavorite} />}
    >
      Files
    </NavItem>
  );
};
