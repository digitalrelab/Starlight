import type { EntryRef } from "@starlight/client";
import { toasts } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatNumber } from "#renderer/lib/format.ts";

const noticeOf = (copies: number, unsaved: number) => {
  if (unsaved === 1) return " 1 separate copy has unsaved work and will be kept.";
  if (unsaved > 1) return ` ${formatNumber(unsaved)} separate copies have unsaved work and will be kept.`;
  if (copies === 0) return "";
  return copies === 1
    ? " 1 separate copy is deleted too."
    : ` ${formatNumber(copies)} separate copies are deleted too.`;
};

export const useUnsavedCopies = (chatIds: ReadonlyArray<string>, open: boolean) => {
  const { queries } = useStarlight();
  const { data: copied = [] } = useQuery({
    ...queries.chats(),
    select: (all) =>
      all
        .filter((chat) => chat.workingProjectId !== chat.projectId && chatIds.includes(chat.id))
        .map(({ id }) => id),
  });
  const { data: unsaved = [] } = useQuery({
    ...queries.unsavedChats(copied),
    enabled: open && copied.length > 0,
  });
  return { unsaved, notice: noticeOf(copied.length, unsaved.length) };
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
