import { useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatNumber } from "#renderer/lib/format.ts";

const noticeOf = (copies: number, unsaved: number) => {
  if (unsaved === 1) return " 1 separate copy has unsaved work and will be kept.";
  if (unsaved > 1) return ` ${formatNumber(unsaved)} separate copies have unsaved work and will be kept.`;
  if (copies === 1) return " 1 separate copy is deleted too.";
  return copies > 1 ? ` ${formatNumber(copies)} separate copies are deleted too.` : "";
};

export const useCopyDeletion = (
  chatIds: ReadonlyArray<string>,
  remove: (discard: ReadonlyArray<string>) => void,
) => {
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
    enabled: copied.length > 0,
  });
  return {
    notice: noticeOf(copied.length, unsaved.length),
    actions: {
      onConfirm: () => remove([]),
      alternative:
        unsaved.length > 0
          ? { action: "Delete unsaved work too", onConfirm: () => remove(unsaved) }
          : undefined,
    },
  };
};
