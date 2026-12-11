import { type Entry, isStuck, stableKey } from "@starlight/client";
import { TrashIcon } from "@starlight/icons";
import { useStore } from "@starlight/store";
import { ConfirmDialog, type ConfirmDialogProps } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatItems } from "#renderer/lib/format.ts";
import { byFolder } from "#renderer/features/files/by-folder.ts";
import type { TrailOf } from "#renderer/features/files/contents.ts";
import { toastFailedItems } from "#renderer/features/files/toast-failed-items.ts";

interface Props {
  readonly projectId: string;
  readonly trailOf: TrailOf;
  readonly entries: ReadonlyArray<Entry>;
  readonly onClose: () => void;
  readonly finalFocus: ConfirmDialogProps["finalFocus"];
}

export const TrashDialog = ({ projectId, trailOf, entries, onClose, finalFocus }: Props) => {
  const { mutations, sessions } = useStarlight();
  const losesEdits = useStore(sessions.unsaved, (unsaved) =>
    entries.some((entry) => isStuck(unsaved.get(stableKey(entry)))),
  );
  const trash = useMutation({
    ...mutations.trashEntries(projectId),
    onSuccess: ({ failed }) =>
      toastFailedItems(failed, (items) => `Couldn’t move ${items} to the Trash`, "moved"),
    meta: { failure: "Couldn’t move to the Trash" },
  });
  const [only] = entries;
  const single = entries.length === 1 && only;
  const recovery = `You can put ${single ? "it" : "them"} back from the Trash`;
  return (
    <ConfirmDialog
      open={entries.length > 0}
      onOpenChange={onClose}
      action="Move to Trash"
      subject={single ? only.name : formatItems(entries.length)}
      message={losesEdits ? `${recovery}, but you’ll lose edits that couldn’t be saved.` : `${recovery}.`}
      icon={TrashIcon}
      onConfirm={() => {
        for (const batch of byFolder(entries, trailOf)) trash.mutate(batch);
      }}
      finalFocus={finalFocus}
    />
  );
};
