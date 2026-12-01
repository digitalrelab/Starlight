import type { Entry, EntryRef } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useState } from "react";
import type { Contents } from "#renderer/features/files/contents.ts";
import { useCloseItem, useShowItem } from "#renderer/features/navigation/use-opened.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { type ViewedEntry, viewedLink } from "./use-entry-view.tsx";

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

export const useListedFile = (file: EntryRef, listing: FileListing | null) => {
  const { queries } = useStarlight();
  const show = useShowItem();
  const close = useCloseItem();
  const [lastSeen, setLastSeen] = useState<Sighting | null>(null);
  const seen = lastSeen && isSame(lastSeen.viewed.entry.ref, file) ? lastSeen : null;
  const seenId = seen?.viewed.entry.fileId ?? null;

  const files = listing?.contents.entries.filter(isFile) ?? [];
  const indexOf = (ref: EntryRef) => files.findIndex((entry) => isSame(entry.ref, ref));
  const exact = indexOf(file);
  const known = exact < 0 && seenId !== null ? files.findIndex(({ fileId }) => fileId === seenId) : exact;

  const { data: linked, isFetching, isError } = useQuery(queries.openedFile(known < 0 ? file : null));
  const index = known < 0 && linked ? indexOf(linked.entry.ref) : known;
  const listed = files[index];
  const viewed: ViewedEntry | null =
    listing && listed
      ? {
          projectId: listing.projectId,
          trail: listing.contents.trailOf(listed),
          entry: listed,
          token: listing.contents.media?.get(listed.fileId)?.token ?? null,
          browsable: true,
          revealAt: null,
        }
      : (viewedLink(linked) ?? seen?.viewed ?? null);

  if (listed && viewed && exact >= 0) {
    if (seen?.index !== index || seen.viewed.entry !== listed) setLastSeen({ index, viewed });
  }

  const movedTo = listed && exact < 0 ? listed.ref : null;
  const followMove = useEffectEvent((ref: EntryRef) => show({ _tag: "File", ref }));
  useEffect(() => {
    if (movedTo) followMove(movedTo);
  }, [movedTo]);

  const isMissing = known < 0 && linked !== undefined && !linked?.location && !isFetching && !isError;
  const isRemoved = isMissing && seen !== null;
  const leave = useEffectEvent(() => {
    const next = seen && files[Math.min(seen.index, files.length - 1)];
    if (next) show({ _tag: "File", ref: next.ref });
    else close();
  });
  useEffect(() => {
    if (isRemoved) leave();
  }, [isRemoved]);

  const isKept = !listed && seen !== null && viewed !== null;
  return {
    viewed,
    isLoading: !viewed && linked === undefined && !isError,
    files: isKept ? files.toSpliced(seen.index, 0, viewed.entry) : files,
    index: isKept ? seen.index : index,
  };
};
