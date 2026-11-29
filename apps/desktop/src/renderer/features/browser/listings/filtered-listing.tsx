import { FilterRemoveIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { EntryRef, FilterRequest } from "@starlight/client";
import { Button, Menu } from "@starlight/ui";
import { DirectoryView } from "#renderer/features/browser/directory-view.tsx";
import { useNaming } from "#renderer/features/browser/naming/session.ts";
import type { Contents } from "#renderer/features/files/contents.ts";
import { useFilteredContents, useWithOpened } from "./filtered-contents.ts";
import type { ListingProps } from "./types.ts";

interface OpenedProps extends Pick<ListingProps, "renderViewer"> {
  readonly contents: Contents;
  readonly file: EntryRef;
}

const Opened = ({ contents, file, renderViewer }: OpenedProps) => {
  const viewed = useWithOpened(contents, file);
  return viewed ? renderViewer(viewed, file) : null;
};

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
      {file ? <Opened contents={contents} file={file} renderViewer={renderViewer} /> : null}
    </>
  );
};
