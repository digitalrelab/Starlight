import { FilterRemoveIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { FilterRequest } from "@starlight/client";
import { Button, Menu } from "@starlight/ui";
import { DirectoryView } from "#renderer/features/browser/directory-view.tsx";
import { useFilteredContents, useWithOpened } from "./filtered-contents.ts";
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
  const viewed = useWithOpened(contents, file);
  return (
    <>
      {layout.component ? (
        <DirectoryView
          key={JSON.stringify([directory, request])}
          projectId={projectId}
          directory={directory}
          contents={contents}
          layout={layout.component}
          sort={sort}
          shown={file}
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
      {file && viewed ? renderViewer(viewed) : null}
    </>
  );
};
