import type { EntryRef } from "@starlight/client";
import { toasts } from "@starlight/ui";
import { SHOW_COPY_LABEL, useShowCopyFolder } from "./use-show-copy.ts";

export const useToastKeptCopies = () => {
  const show = useShowCopyFolder();
  return (kept: ReadonlyArray<EntryRef>) => {
    for (const folder of kept) {
      toasts.add({
        title: "Separate copy kept",
        description: folder.id,
        timeout: 0,
        actionProps: { children: SHOW_COPY_LABEL, onClick: () => show(folder) },
      });
    }
  };
};
