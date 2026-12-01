import { FilterRemoveIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { FilterRequest } from "@starlight/client";
import { Button, Menu } from "@starlight/ui";
import { DirectoryView } from "#renderer/features/browser/directory-view.tsx";
import { useNaming } from "#renderer/features/browser/naming/session.ts";
import { useFilteredContents } from "./filtered-contents.ts";
import type { ListingProps } from "./types.ts";

interface Props extends ListingProps {
  readonly request: FilterRequest;
  readonly onClear: () => void;
}

export const FilteredListing = ({
  project,
  directory,
  trail,
  name,
  file,
  initialSelection,
  layout,
  sort,
  request,
  onOpen,
  onIntent,
  onClear,
  renderViewer,
}: Props) => {
  const projectId = project.id;
  const contents = useFilteredContents({ projectId, directory, name, depth: trail.length, request });
  const naming = useNaming(directory);
  return (
    <>
      {layout.component ? (
        <DirectoryView
          key={JSON.stringify([directory, request])}
          projectId={projectId}
          directory={directory}
          contents={contents}
          naming={naming}
          layout={layout.component}
          sort={sort}
          shown={file}
          initialSelection={initialSelection}
          empty={
            <div className="flex flex-col items-center gap-3">
              No matches
              <Button intent="secondary" onClick={onClear}>
                Clear filters
              </Button>
            </div>
          }
          background={
            <Menu.Item icon={FilterRemoveIcon} onClick={onClear}>
              Clear filters
            </Menu.Item>
          }
          onOpen={onOpen}
          onIntent={onIntent}
        />
      ) : null}
      {renderViewer(contents)}
    </>
  );
};
