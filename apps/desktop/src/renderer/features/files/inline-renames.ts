import { type EntryRef, entryKey } from "@starlight/client";
import { useEffect } from "react";

const inlineRenames = new Map<string, () => void>();

export const useInlineRename = (ref: EntryRef, rename: () => void) => {
  const key = entryKey(ref);
  useEffect(() => {
    inlineRenames.set(key, rename);
    return () => {
      if (inlineRenames.get(key) === rename) inlineRenames.delete(key);
    };
  }, [key, rename]);
};

export const renameInline = (ref: EntryRef) => {
  const rename = inlineRenames.get(entryKey(ref));
  rename?.();
  return rename !== undefined;
};
