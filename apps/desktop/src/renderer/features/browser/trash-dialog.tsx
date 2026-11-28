import { Delete02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { Entry, EntryRef } from "@starlight/client";
import { ConfirmDialog, type ConfirmDialogProps, toastFailure } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatItems } from "#renderer/lib/format.ts";
import { toastUnmoved } from "./toast-unmoved.ts";

export interface Trashing {
  readonly open: boolean;
  readonly entries: ReadonlyArray<Entry>;
}

interface Props {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly trashing: Trashing;
  readonly onOpenChange: (open: boolean) => void;
  readonly finalFocus: ConfirmDialogProps["finalFocus"];
}

export const TrashDialog = ({
  projectId,
  directory,
  trashing: { open, entries },
  onOpenChange,
  finalFocus,
}: Props) => {
  const { mutations } = useStarlight();
  const trash = useMutation({
    ...mutations.trashEntries(projectId, directory),
    onSuccess: ({ failed }) => toastUnmoved(failed, (items) => `Couldn’t move ${items} to the Trash`),
    onError: (error) => toastFailure("Couldn’t move to the Trash", error.message),
  });
  const [only] = entries;
  const single = entries.length === 1 && only;
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      action="Move to Trash"
      subject={single ? only.name : formatItems(entries.length)}
      message={`You can put ${single ? "it" : "them"} back from the Trash.`}
      icon={Delete02Icon}
      onConfirm={() => trash.mutate(entries)}
      finalFocus={finalFocus}
    />
  );
};
