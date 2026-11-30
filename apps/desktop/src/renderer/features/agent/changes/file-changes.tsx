import { type EntryRef, entryKey, entryName, fileKindOf } from "@starlight/client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";
import { DiffView } from "#renderer/features/diffs/diff-view.tsx";
import { Notice } from "#renderer/features/viewer/media.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import type { ShownFile } from "./use-shown-file.ts";

const PREFETCHED_LINES = 2000;
const END_SPACE = 72;

const isSmall = ({ file: { lines } }: ShownFile) =>
  lines !== null && lines.added + lines.removed <= PREFETCHED_LINES;

interface Props {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly shown: ShownFile;
  readonly next: ShownFile | null;
}

export const FileChanges = ({ projectId, directory, shown, next }: Props) => {
  const { queries, queryClient } = useStarlight();
  const diffOf = ({ file, from }: ShownFile) => queries.fileDiff(projectId, directory, file, from);
  const { data: hunks, isSuccess, error } = useQuery({ ...diffOf(shown), placeholderData: keepPreviousData });

  const prefetchNext = useEffectEvent((key: string) => {
    if (next && entryKey(next.file.ref) === key && isSmall(next)) {
      void queryClient.prefetchQuery(diffOf(next));
    }
  });
  const nextKey = next && entryKey(next.file.ref);
  useEffect(() => {
    if (isSuccess && nextKey !== null) prefetchNext(nextKey);
  }, [isSuccess, nextKey]);

  const kind = fileKindOf(entryName(shown.file.ref));
  if (error) return <Notice kind={kind}>{error.message}</Notice>;
  if (hunks === undefined) return null;
  if (hunks === null) return <Notice kind={kind}>Can’t show changes to this file</Notice>;
  return hunks.length > 0 ? (
    <DiffView hunks={hunks} endSpace={END_SPACE} />
  ) : (
    <Notice kind={kind}>No lines to show</Notice>
  );
};
