import { type Entry, type EntryRef, entryKey } from "@starlight/client";
import { useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { type Contents, useLoadMore } from "#renderer/features/files/contents.ts";
import { useCloseItem, useOpenedItem, useShowItem } from "#renderer/features/navigation/use-opened.ts";
import { FolderNavigation } from "./folder-navigation.tsx";
import { pagerFor } from "./pager-for.ts";
import { UNAVAILABLE, useEntryView } from "./use-entry-view.tsx";
import { type FileListing, useListedFile } from "./use-listed-file.ts";
import { usePrefetchEntry } from "./use-prefetch-entry.ts";
import { ViewerFrame } from "./viewer-frame.tsx";

const UNLISTED: Contents = {
  entries: [],
  media: undefined,
  trailOf: () => [],
  locationOf: null,
  hasMore: false,
  loadMore: null,
};

const usePrefetch = (listing: FileListing | null) => {
  const prefetchEntry = usePrefetchEntry();
  return (entry: Entry) => {
    const directory = listing?.contents.trailOf(entry).at(-1)?.ref;
    if (listing && directory) prefetchEntry(listing.projectId, directory, entry);
  };
};

interface Props {
  readonly backTo: string;
  readonly listing?: FileListing;
}

interface OpenFileProps {
  readonly backTo: string;
  readonly file: EntryRef;
  readonly listing: FileListing | null;
}

const OpenFile = ({ backTo, file, listing }: OpenFileProps) => {
  const contents = listing?.contents ?? UNLISTED;
  const { entries, media, hasMore } = contents;
  const { viewed, isLoading, files, index } = useListedFile(file, listing);
  const composing = useRouterState({ select: ({ location }) => location.state.composing });
  const view = useEntryView(viewed, composing === entryKey(file));
  const show = useShowItem();
  const close = useCloseItem();
  const showFile = (ref: EntryRef) => show({ _tag: "File", ref });

  const prefetch = usePrefetch(listing);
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
      {...(view ?? (isLoading ? null : UNAVAILABLE))}
    />
  );
};

export const FileViewer = ({ backTo, listing }: Props) => {
  const opened = useOpenedItem();
  return opened?._tag === "File" ? (
    <OpenFile backTo={backTo} file={opened.ref} listing={listing ?? null} />
  ) : null;
};
