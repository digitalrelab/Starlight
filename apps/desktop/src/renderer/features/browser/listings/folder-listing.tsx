import type { EntryRef } from "@starlight/client";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { DirectoryView } from "#renderer/features/browser/directory-view.tsx";
import { useListedEntries } from "#renderer/features/browser/listed-entries.ts";
import { useNaming } from "#renderer/features/browser/naming/session.ts";
import { PanelView } from "#renderer/features/browser/panel/panel-view.tsx";
import { useFoldersAhead } from "#renderer/features/browser/use-folders-ahead.ts";
import type { Contents } from "#renderer/features/files/contents.ts";
import { useDirectoryMedia } from "#renderer/features/files/directory-media.ts";
import { directoryKey } from "#renderer/features/navigation/directory-search.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import type { ListingProps } from "./types.ts";

interface Props extends ListingProps {
  readonly preloadFolder: (folder: EntryRef) => Promise<unknown>;
  readonly onNavigate: (directory: EntryRef | null) => void;
  readonly onOpenFile: (directory: EntryRef, file: EntryRef) => void;
}

export const FolderListing = ({
  project,
  directory,
  trail,
  name,
  file,
  initialSelection,
  layout,
  sort,
  preloadFolder,
  onOpen,
  onIntent,
  onNavigate,
  onOpenFile,
  renderViewer,
}: Props) => {
  const projectId = project.id;
  const { queries, subscriptions } = useStarlight();
  const { data: listing } = useSuspenseQuery(queries.entries(projectId, directory));
  const naming = useNaming(directory);
  const listed = useListedEntries(projectId);
  const entries = listed(listing);
  const media = useDirectoryMedia(projectId, directory);
  const { needsMedia } = layout;
  useEffect(
    () => (directory && needsMedia ? subscriptions.media(projectId, directory) : undefined),
    [subscriptions, projectId, directory, needsMedia],
  );
  useFoldersAhead(projectId, entries, preloadFolder);
  const folders = directory ? [{ ref: directory, name }] : [];
  const contents: Contents = {
    entries,
    media,
    trailOf: () => folders,
    locationOf: null,
    hasMore: false,
    loadMore: null,
  };
  return (
    <>
      {layout.component ? (
        <DirectoryView
          key={directoryKey(directory)}
          projectId={projectId}
          directory={directory}
          contents={contents}
          naming={naming}
          layout={layout.component}
          sort={sort}
          shown={file}
          initialSelection={initialSelection}
          empty="Empty folder"
          onOpen={onOpen}
          onIntent={onIntent}
        />
      ) : (
        <PanelView
          project={project}
          directory={directory}
          trail={trail}
          shown={file}
          initialSelection={initialSelection}
          onNavigate={onNavigate}
          onOpenFile={onOpenFile}
        />
      )}
      {file ? renderViewer({ ...contents, entries: listed(listing, file) }, file) : null}
    </>
  );
};
