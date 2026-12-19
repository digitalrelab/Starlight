import { type ComparedFile, entryKey, type EntryRef, type ReadyComparison } from "@starlight/client";
import { useState } from "react";

export interface ShownFile {
  readonly file: ComparedFile;
  readonly from: string;
}

export const useShownFile = (comparison: ReadyComparison | null, requested: EntryRef | null) => {
  const [shown, setShown] = useState<ShownFile | null>(null);
  const find = (wanted: EntryRef) => {
    const key = entryKey(wanted);
    return comparison?.files.find(({ ref }) => entryKey(ref) === key);
  };
  const file = (requested && find(requested)) ?? (shown ? find(shown.file.ref) : comparison?.files[0]);
  const latest = comparison && file ? { file, from: comparison.from } : null;
  if (!comparison && shown) setShown(null);
  if (latest && (!shown || entryKey(latest.file.ref) !== entryKey(shown.file.ref))) setShown(latest);

  return {
    shown,
    outdated: comparison !== null && shown !== null && shown.file.version !== file?.version,
    refresh: () => setShown(latest),
  };
};
