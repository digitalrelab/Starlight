import type { EntryRef } from "@starlight/client";
import { toasts } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatNumber } from "#renderer/lib/format.ts";

const keptMessage = (count: number) =>
  count === 1
    ? "1 separate copy has unsaved work and will be kept."
    : `${formatNumber(count)} separate copies have unsaved work and will be kept.`;

export const useUnsavedCopies = (chatIds: ReadonlyArray<string>, open: boolean) => {
  const { queries } = useStarlight();
  const { data: unsaved = [] } = useQuery({
    ...queries.unsavedChats(chatIds),
    enabled: open && chatIds.length > 0,
  });
  return { unsaved, notice: unsaved.length > 0 ? ` ${keptMessage(unsaved.length)}` : "" };
};

export const useToastKeptCopies = () => {
  const { mutations } = useStarlight();
  const { mutate: show } = useMutation({
    ...mutations.showInFinder(),
    meta: { failure: "Couldn’t show the separate copy" },
  });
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
