import { Folder01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { NavItem } from "@starlight/ui";
import { Link } from "@tanstack/react-router";
import { useLastDirectory } from "#renderer/features/projects/project-memory.ts";
import { directoryLink } from "./directory-search.ts";

export const FilesNavItem = ({ projectId }: { readonly projectId: string }) => {
  const directory = useLastDirectory(projectId);
  return (
    <NavItem
      icon={Folder01Icon}
      render={
        <Link
          {...directoryLink(projectId, directory)}
          activeOptions={{ exact: true, includeSearch: false }}
        />
      }
    >
      Files
    </NavItem>
  );
};
