import type { Entry, EntryRef } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useState } from "react";
import type { Contents } from "#renderer/features/files/contents.ts";
import { useCloseItem, useShowItem } from "#renderer/features/navigation/use-opened.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { type ViewedEntry, viewedEntryOf } from "./use-entry-view.tsx";

export interface FileListing {
  readonly projectId: string;
  readonly contents: Contents;
}

interface Sighting {
  readonly index: number;
  readonly viewed: ViewedEntry;
}

const isSame = (a: EntryRef, b: EntryRef) => a.id === b.id && a.source === b.source;

const isFile = ({ kind }: Entry) => kind === "file";

export const useViewedFile = (file: EntryRef, listing: FileListing | undefined) => {
  const { queries } = useStarlight();
  const show = useShowItem();
  const showFile = (ref: EntryRef) => show({ _tag: "File", ref });
  const close = useCloseItem();
  const [lastSeen, setLastSeen] = useState<Sighting | null>(null);
  const seen = lastSeen && isSame(lastSeen.viewed.entry.ref, file) ? lastSeen : null;
  const seenId = seen?.viewed.entry.fileId ?? null;

  const files = listing?.contents.entries.filter(isFile) ?? [];
  const indexOf = (ref: EntryRef) => files.findIndex((entry) => isSame(entry.ref, ref));
  const refIndex = indexOf(file);
  const knownIndex =
    refIndex < 0 && seenId !== null ? files.findIndex(({ fileId }) => fileId === seenId) : refIndex;

  const { data: linked, isFetching, isError } = useQuery(queries.openedFile(knownIndex < 0 ? file : null));
  const resolved = linked === undefined && isError ? null : viewedEntryOf(linked);
  const index = linked ? indexOf(linked.entry.ref) : knownIndex;
  const listed = files[index];
  const viewed: ViewedEntry | null | undefined =
    listing && listed
      ? {
          projectId: listing.projectId,
          trail: listing.contents.trailOf(listed),
          entry: listed,
          token: listing.contents.media?.get(listed.fileId)?.token ?? null,
          browsable: true,
          revealAt: null,
        }
      : seen
        ? (resolved ?? seen.viewed)
        : resolved;

  const isSighted = listed && viewed && refIndex >= 0;
  if (isSighted && (seen?.index !== index || seen.viewed.entry !== listed)) setLastSeen({ index, viewed });

  const movedTo = listed && refIndex < 0 ? listed.ref : null;
  const followMove = useEffectEvent(showFile);
  useEffect(() => {
    if (movedTo) followMove(movedTo);
  }, [movedTo]);

  const isRemoved = seen !== null && resolved === null && !isFetching && !isError;
  const leave = useEffectEvent(() => {
    const next = seen && files[Math.min(seen.index, files.length - 1)];
    if (next) showFile(next.ref);
    else close();
  });
  useEffect(() => {
    if (isRemoved) leave();
  }, [isRemoved]);

  const isKept = !listed && seen && viewed;
  return {
    viewed,
    files: isKept ? files.toSpliced(seen.index, 0, viewed.entry) : files,
    index: isKept ? seen.index : index,
    showFile,
    close,
  };
};
