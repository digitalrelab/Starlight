import type { EntryRef } from "@starlight/client";
import { toastWithAction } from "@starlight/ui";
import { useOpenEntry } from "#renderer/features/references/use-follow-link.ts";

export const useToastSaved = () => {
  const open = useOpenEntry();
  return (saved: EntryRef, title: string) =>
    toastWithAction({ title }, { label: "Open", run: () => open(saved) });
};
