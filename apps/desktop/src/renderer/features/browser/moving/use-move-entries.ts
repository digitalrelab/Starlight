import type { Crumb, EntryIdentity, MoveRequest } from "@starlight/client";
import { toastFailure, toasts } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { toastUnmoved } from "#renderer/features/browser/toast-unmoved.ts";
import { formatItems } from "#renderer/lib/format.ts";
import type { Carried } from "./transfer.ts";

export const useMoveEntries = (projectId: string) => {
  const { mutations } = useStarlight();
  const { mutateAsync } = useMutation(mutations.moveEntries(projectId));

  const send = (request: MoveRequest, onMoved: (entries: ReadonlyArray<EntryIdentity>) => void) =>
    mutateAsync(request).then(
      ({ moved, failed }) => {
        if (moved.length > 0) onMoved(moved);
        toastUnmoved(failed, (items) => `Couldn’t move ${items}`);
      },
      (error: Error) => toastFailure(`Couldn’t move ${formatItems(request.entries.length)}`, error.message),
    );

  return ({ directory, entries }: Carried, { ref: into, name }: Crumb) =>
    send({ directory, entries, into }, (moved) => {
      const toast = toasts.add({
        title: `Moved ${formatItems(moved.length)} to ${name}`,
        actionProps: {
          children: "Undo",
          onClick: () => {
            toasts.close(toast);
            void send({ directory: into, entries: moved, into: directory }, (restored) =>
              toasts.add({ title: `Moved ${formatItems(restored.length)} back` }),
            );
          },
        },
      });
    });
};
