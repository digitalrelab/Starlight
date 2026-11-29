import { useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatNumber } from "#renderer/lib/format.ts";

const formatCopies = (count: number) =>
  count === 1 ? "1 separate copy" : `${formatNumber(count)} separate copies`;

const noticeOf = (deleted: number, unsaved: number) =>
  [
    deleted > 0 ? ` ${formatCopies(deleted)} will be deleted too.` : "",
    unsaved > 0 ? ` ${formatCopies(unsaved)} with unsaved work will be kept.` : "",
  ].join("");

export const useCopyDeletion = (
  chatIds: ReadonlyArray<string>,
  remove: (discard: ReadonlyArray<string>) => void,
) => {
  const { queries } = useStarlight();
  const { data: copied = [] } = useQuery({
    ...queries.chats(),
    select: (all) =>
      all
        .filter(
          ({ id, projectId, workingProjectId }) =>
            workingProjectId !== null && workingProjectId !== projectId && chatIds.includes(id),
        )
        .map(({ id }) => id),
  });
  const { data: unsaved } = useQuery({
    ...queries.unsavedChats(copied),
    enabled: copied.length > 0,
  });
  return {
    notice: unsaved ? noticeOf(copied.length - unsaved.length, unsaved.length) : "",
    actions: {
      onConfirm: () => remove([]),
      alternative:
        unsaved && unsaved.length > 0
          ? { action: "Delete unsaved work too", onConfirm: () => remove(unsaved) }
          : undefined,
    },
  };
};
