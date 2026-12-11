import type { EntryRef } from "@starlight/client";
import { PasteIcon } from "@starlight/icons";
import { addToast, Menu } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toastFailedItems } from "#renderer/features/files/toast-failed-items.ts";
import { useStarlight } from "#renderer/lib/context.ts";

export const usePasteEntries = (projectId: string, onPasted: (pasted: ReadonlyArray<EntryRef>) => void) => {
  const { mutations } = useStarlight();
  const { mutate } = useMutation({
    ...mutations.pasteEntries(projectId),
    onSuccess: (outcome) => {
      if (!outcome) {
        addToast({ title: "No files to paste" });
        return;
      }
      toastFailedItems(outcome.failed, (items) => `Couldn’t paste ${items}`, "pasted");
      onPasted(outcome.pasted);
    },
    meta: { failure: "Couldn’t paste" },
  });
  return mutate;
};

interface Props {
  readonly directory: EntryRef;
  readonly paste: (directory: EntryRef) => void;
}

export const PasteMenuItem = ({ directory, paste }: Props) => {
  const { queries } = useStarlight();
  const { data: pastable } = useQuery(queries.clipboardEntries());
  return (
    <Menu.Item icon={PasteIcon} disabled={!pastable?.length} onClick={() => paste(directory)}>
      Paste
    </Menu.Item>
  );
};
