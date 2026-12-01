import { type Entry, type EntryRef, entryKey } from "@starlight/client";
import { useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { type Contents, type TrailOf, useLoadMore } from "#renderer/features/files/contents.ts";
import { useOpenedFile } from "#renderer/features/navigation/use-opened.ts";
import { FolderNavigation } from "./folder-navigation.tsx";
import { pagerFor } from "./pager-for.ts";
import { useEntryView } from "./use-entry-view.tsx";
import { usePrefetchEntry } from "./use-prefetch-entry.ts";
import { type FileListing, useViewedFile } from "./use-viewed-file.ts";
import { ViewerFrame } from "./viewer-frame.tsx";

const UNLISTED: Contents = {
  entries: [],
  media: undefined,
  trailOf: () => [],
  locationOf: null,
  hasMore: false,
  loadMore: null,
};

const usePrefetch = (projectId: string | undefined, trailOf: TrailOf) => {
  const prefetchEntry = usePrefetchEntry();
  return (entry: Entry) => {
    const directory = trailOf(entry).at(-1)?.ref;
    if (projectId && directory) prefetchEntry(projectId, directory, entry);
  };
};

interface Props {
  readonly backTo: string;
  readonly listing?: FileListing;
}

interface OpenedFileViewerProps extends Props {
  readonly file: EntryRef;
}

const OpenedFileViewer = ({ backTo, file, listing }: OpenedFileViewerProps) => {
  const contents = listing?.contents ?? UNLISTED;
  const { entries, media, trailOf, hasMore } = contents;
  const { viewed, files, index, showFile, close } = useViewedFile(file, listing);
  const composing = useRouterState({ select: ({ location }) => location.state.composing });
  const view = useEntryView(viewed, composing === entryKey(file));

  const prefetch = usePrefetch(listing?.projectId, trailOf);
  const previous = files[index - 1];
  const next = index < 0 ? undefined : files[index + 1];
  useLoadMore(entries.length - files.length + index, contents);
  useEffect(() => {
    if (next) prefetch(next);
    if (previous) prefetch(previous);
  }, [prefetch, next, previous]);

  const pager = index < 0 ? null : pagerFor(files, index, ({ ref }) => showFile(ref));
  return (
    <ViewerFrame
      backTo={backTo}
      pager={pager}
      navigation={
        pager ? (
          <FolderNavigation
            name={backTo}
            files={files}
            hasMore={hasMore}
            media={media}
            index={index}
            {...pager}
            onShow={showFile}
            onIntent={prefetch}
          />
        ) : null
      }
      onClose={close}
      {...view}
    />
  );
};

export const FileViewer = (props: Props) => {
  const file = useOpenedFile();
  return file && <OpenedFileViewer {...props} file={file} />;
};
