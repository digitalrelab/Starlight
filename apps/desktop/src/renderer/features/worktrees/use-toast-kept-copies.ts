import type { EntryRef } from "@starlight/client";
import { toasts } from "@starlight/ui";
import { SHOW_IN_FILE_MANAGER } from "#renderer/lib/file-manager.tsx";
import { useShowCopyFolder } from "./use-show-copy.ts";

export const useToastKeptCopies = () => {
  const show = useShowCopyFolder();
  return (kept: ReadonlyArray<EntryRef>) => {
    for (const folder of kept) {
      toasts.add({
        title: "Separate copy kept",
        description: folder.id,
        timeout: 0,
        actionProps: { children: SHOW_IN_FILE_MANAGER, onClick: () => show(folder) },
      });
    }
  };
};
