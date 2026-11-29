import type { EntryRef } from "@starlight/client";
import { toasts } from "@starlight/ui";
import { useShowCopy } from "./use-show-copy.ts";

export const useToastKeptCopies = () => {
  const show = useShowCopy();
  return (kept: ReadonlyArray<EntryRef>) => {
    for (const folder of kept) {
      toasts.add({
        title: "Separate copy kept",
        description: folder.id,
        timeout: 0,
        actionProps: { children: "Show in Finder", onClick: () => show(folder) },
      });
    }
  };
};
