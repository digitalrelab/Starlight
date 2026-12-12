import { type Reference, referenceUrl } from "@starlight/client";
import { useEffect } from "react";

const inlineRenames = new Map<string, Set<() => void>>();

export const useInlineRename = (reference: Reference, rename: () => void) => {
  const key = referenceUrl(reference);
  useEffect(() => {
    const renames = inlineRenames.get(key) ?? new Set();
    inlineRenames.set(key, renames.add(rename));
    return () => {
      renames.delete(rename);
      if (renames.size === 0) inlineRenames.delete(key);
    };
  }, [key, rename]);
};

export const renameInline = (reference: Reference) => {
  const rename = [...(inlineRenames.get(referenceUrl(reference)) ?? [])].at(-1);
  rename?.();
  return rename !== undefined;
};
