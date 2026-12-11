import { addToast } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { toastFailedItems } from "#renderer/features/files/toast-failed-items.ts";
import { useStarlight } from "#renderer/lib/context.ts";

export const usePasteEntries = (projectId: string) => {
  const { mutations } = useStarlight();
  const { mutate } = useMutation({
    ...mutations.pasteEntries(projectId),
    onSuccess: (outcome) => {
      if (outcome) toastFailedItems(outcome.failed, (items) => `Couldn’t paste ${items}`, "pasted");
      else addToast({ title: "No files to paste" });
    },
    meta: { failure: "Couldn’t paste" },
  });
  return mutate;
};
