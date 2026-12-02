import type { EntryRef } from "@starlight/client";
import { addToast } from "@starlight/ui";
import { useOpenEntry } from "#renderer/features/references/use-follow-link.ts";

export const useToastSaved = () => {
  const open = useOpenEntry();
  return (saved: EntryRef, title: string) =>
    addToast({ title, action: { label: "Open", run: () => open(saved) } });
};
