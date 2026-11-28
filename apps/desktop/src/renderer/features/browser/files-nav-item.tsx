import { Folder01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { NavItem } from "@starlight/ui";
import { Link } from "@tanstack/react-router";
import { useLastDirectory } from "#renderer/features/projects/project-memory.ts";
import { toDirectorySearch } from "./directory-search.ts";

export const FilesNavItem = ({ projectId }: { readonly projectId: string }) => {
  const directory = useLastDirectory(projectId);
  return (
    <NavItem
      icon={Folder01Icon}
      render={
        <Link
          to="/p/$projectId"
          params={{ projectId }}
          search={toDirectorySearch(directory)}
          activeOptions={{ exact: true, includeSearch: false }}
        />
      }
    >
      Files
    </NavItem>
  );
};
