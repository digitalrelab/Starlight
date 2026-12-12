import { isStuck, stableKey } from "@starlight/client";
import { TrashIcon } from "@starlight/icons";
import { useStore } from "@starlight/store";
import { ConfirmDialog } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatItems } from "#renderer/lib/format.ts";
import { byFolder } from "#renderer/features/files/by-folder.ts";
import { toastFailedItems } from "#renderer/features/files/toast-failed-items.ts";
import type { TrashRequest } from "./entry-requests.ts";

interface Props {
  readonly request: TrashRequest;
  readonly open: boolean;
  readonly onClose: () => void;
}

export const TrashDialog = ({
  request: { projectId, trailOf, entries, finalFocus },
  open,
  onClose,
}: Props) => {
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
      open={open}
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
