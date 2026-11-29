import type { Entry, EntryRef } from "@starlight/client";
import { useEffect, useEffectEvent, useState } from "react";
import { type Contents, type TrailOf, useLoadMore } from "#renderer/features/files/contents.ts";
import { entryView } from "./entry-view.tsx";
import { FolderNavigation } from "./folder-navigation.tsx";
import { usePrefetchEntry } from "./use-prefetch-entry.ts";
import { ViewerFrame } from "./viewer-frame.tsx";

interface Props {
  readonly projectId: string;
  readonly name: string;
  readonly contents: Contents;
  readonly file: EntryRef;
  readonly composing: boolean;
  readonly onShow: (file: EntryRef) => void;
  readonly onClose: () => void;
}

const usePrefetch = (projectId: string, trailOf: TrailOf) => {
  const prefetchEntry = usePrefetchEntry();
  return (entry: Entry) => {
    const directory = trailOf(entry).at(-1)?.ref;
    if (directory) prefetchEntry(projectId, directory, entry);
  };
};

export const FileViewer = ({ projectId, name, contents, file, composing, onShow, onClose }: Props) => {
  const { entries, media, trailOf, hasMore } = contents;
  const files = entries.filter((entry) => entry.kind === "file");
  const sequenced = files.length > 1;
  const listedAt = files.findIndex(({ ref }) => ref.id === file.id && ref.source === file.source);
  const [shownAt, setShownAt] = useState(listedAt);
  const [shownFileId, setShownFileId] = useState(files[listedAt]?.fileId ?? null);
  const index =
    listedAt >= 0 ? listedAt : files.findIndex(({ fileId }) => fileId !== null && fileId === shownFileId);
  const current = files[index];
  const folder = current && trailOf(current).at(-1);
  if (index >= 0 && index !== shownAt) setShownAt(index);
  if (current && current.fileId !== shownFileId) setShownFileId(current.fileId);
  const previous = index > 0 ? files[index - 1] : undefined;
  const next = index >= 0 ? files[index + 1] : undefined;
  const prefetch = usePrefetch(projectId, trailOf);
  useLoadMore(entries.length - files.length + index, contents);
  useEffect(() => {
    if (next) prefetch(next);
    if (previous) prefetch(previous);
  }, [prefetch, next, previous]);

  const recover = useEffectEvent((found: Entry | undefined) => {
    const fallback = found ?? files[Math.min(shownAt, files.length - 1)];
    if (fallback) onShow(fallback.ref);
    else onClose();
  });
  useEffect(() => {
    if (listedAt < 0) recover(current);
  }, [listedAt, current]);

  const onPrevious = previous && (() => onShow(previous.ref));
  const onNext = next && (() => onShow(next.ref));
  const view = folder
    ? entryView({
        projectId,
        folder,
        entry: current,
        token: media?.get(current.fileId)?.token ?? null,
        composing,
      })
    : { title: null, children: null };

  return (
    <ViewerFrame
      name={name}
      pager={sequenced ? { onPrevious, onNext } : null}
      navigation={
        sequenced ? (
          <FolderNavigation
            name={name}
            files={files}
            hasMore={hasMore}
            media={media}
            index={index}
            onPrevious={onPrevious}
            onNext={onNext}
            onShow={onShow}
            onIntent={prefetch}
          />
        ) : null
      }
      onClose={onClose}
      {...view}
    />
  );
};
