import type { Crumb, MoveRequest } from "@starlight/client";
import { addToast, toastFailure } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { toastFailedItems } from "#renderer/features/files/toast-failed-items.ts";
import { formatItems } from "#renderer/lib/format.ts";
import { batchesOutside, type Carried, countOf } from "./transfer.ts";

export const useMoveEntries = (projectId: string) => {
  const { mutations } = useStarlight();
  const { mutateAsync } = useMutation(mutations.moveEntries(projectId));

  const send = (request: MoveRequest): Promise<MoveRequest> =>
    mutateAsync(request).then(
      ({ moved, failed }) => {
        toastFailedItems(failed, (items) => `Couldn’t move ${items}`, "moved");
        return { ...request, entries: moved };
      },
      (error: Error) => {
        toastFailure(`Couldn’t move ${formatItems(request.entries.length)}`, error.message);
        return { ...request, entries: [] };
      },
    );

  const sendAll = async (
    requests: ReadonlyArray<MoveRequest>,
    onMoved: (moved: ReadonlyArray<MoveRequest>, items: string) => void,
  ) => {
    const moved = (await Promise.all(requests.map(send))).filter(({ entries }) => entries.length > 0);
    if (moved.length > 0) onMoved(moved, formatItems(countOf(moved)));
  };

  return (carried: Carried, folder: Crumb) =>
    sendAll(
      batchesOutside(carried, folder).map(({ directory, entries }) => ({
        directory,
        entries,
        into: folder.ref,
      })),
      (moved, items) =>
        addToast({
          title: `Moved ${items} to ${folder.name}`,
          action: {
            label: "Undo",
            run: () =>
              sendAll(
                moved.map(({ directory, entries, into }) => ({ directory: into, entries, into: directory })),
                (_restored, restored) => addToast({ title: `Moved ${restored} back` }),
              ),
          },
        }),
    );
};
