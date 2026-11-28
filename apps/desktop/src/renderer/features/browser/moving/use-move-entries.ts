import type { Crumb, MoveRequest } from "@starlight/client";
import { toasts } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatItems, formatNumber } from "#renderer/lib/format.ts";
import type { Carried } from "./transfer.ts";

const reportFailure = (title: string, description: string) =>
  toasts.add({ title, description, priority: "high" });

export const useMoveEntries = (projectId: string) => {
  const { mutations } = useStarlight();
  const { mutateAsync } = useMutation(mutations.moveEntries(projectId));

  const send = (request: MoveRequest, onMoved: (names: ReadonlyArray<string>) => void) =>
    mutateAsync(request).then(
      ({ moved, failed: [first, ...rest] }) => {
        if (moved.length > 0) onMoved(moved);
        if (!first) return;
        const more = rest.length > 0 ? ` ${formatNumber(rest.length)} more couldn’t be moved.` : "";
        reportFailure(`Couldn’t move ${formatItems(rest.length + 1)}`, `${first.message}${more}`);
      },
      (error: Error) => reportFailure("Couldn’t move", error.message),
    );

  return ({ directory, names }: Carried, { ref: into, name }: Crumb) =>
    send({ directory, names, into }, (moved) => {
      const toast = toasts.add({
        title: `Moved ${formatItems(moved.length)} to ${name}`,
        actionProps: {
          children: "Undo",
          onClick: () => {
            toasts.close(toast);
            void send({ directory: into, names: moved, into: directory }, (restored) =>
              toasts.add({ title: `Moved ${formatItems(restored.length)} back` }),
            );
          },
        },
      });
    });
};
