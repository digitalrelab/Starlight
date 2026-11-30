import type { EntryRef } from "@starlight/client";
import { toasts } from "@starlight/ui";
import { useOpenEntry } from "#renderer/features/references/use-follow-link.ts";

export const useToastSaved = () => {
  const open = useOpenEntry();
  return (saved: EntryRef, title: string) => {
    const toast = toasts.add({
      title,
      actionProps: {
        children: "Open",
        onClick: () => {
          toasts.close(toast);
          void open(saved);
        },
      },
    });
  };
};
