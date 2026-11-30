import { type ComparedFile, entryKey, type EntryRef, type ReadyComparison } from "@starlight/client";
import { useState } from "react";

export interface ShownFile {
  readonly file: ComparedFile;
  readonly from: string;
}

export const useShownFile = (comparison: ReadyComparison | null, requested: EntryRef | null) => {
  const [shown, setShown] = useState<ShownFile | null>(null);
  const shownKey = shown && entryKey(shown.file.ref);
  const key = requested ? entryKey(requested) : shownKey;
  const file =
    key === null ? comparison?.files[0] : comparison?.files.find(({ ref }) => entryKey(ref) === key);
  const latest = comparison && file ? { file, from: comparison.from } : null;
  if (latest && entryKey(latest.file.ref) !== shownKey) setShown(latest);

  return {
    shown,
    outdated: comparison !== null && shown !== null && shown.file.version !== file?.version,
    refresh: () => setShown(latest),
  };
};
