import type { Crumb, EntryBatch, MoveRequest } from "@starlight/client";
import { toastFailure, toasts } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { toastUnmoved } from "#renderer/features/browser/toast-unmoved.ts";
import { formatItems } from "#renderer/lib/format.ts";
import { batchesOutside, type Carried } from "./transfer.ts";

const countOf = (batches: ReadonlyArray<EntryBatch>) =>
  batches.reduce((total, { entries }) => total + entries.length, 0);

export const useMoveEntries = (projectId: string) => {
  const { mutations } = useStarlight();
  const { mutateAsync } = useMutation(mutations.moveEntries(projectId));

  const send = (request: MoveRequest): Promise<MoveRequest> =>
    mutateAsync(request).then(
      ({ moved, failed }) => {
        toastUnmoved(failed, (items) => `Couldn’t move ${items}`);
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
      (moved, items) => {
        const toast = toasts.add({
          title: `Moved ${items} to ${folder.name}`,
          actionProps: {
            children: "Undo",
            onClick: () => {
              toasts.close(toast);
              void sendAll(
                moved.map(({ directory, entries, into }) => ({ directory: into, entries, into: directory })),
                (_restored, restored) => toasts.add({ title: `Moved ${restored} back` }),
              );
            },
          },
        });
      },
    );
};
