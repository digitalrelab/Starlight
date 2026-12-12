import { RenameDialog } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { selectStem } from "#renderer/features/files/name-field.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { useRequest } from "#renderer/lib/use-request.ts";
import { nounOf } from "./entry-noun.ts";
import { type RenameRequest, renameRequest, trashRequest } from "./entry-requests.ts";
import { TrashDialog } from "./trash-dialog.tsx";

interface RenameProps {
  readonly request: RenameRequest;
  readonly open: boolean;
  readonly onClose: () => void;
}

const RenameEntryDialog = ({ request: { projectId, directory, entry }, open, onClose }: RenameProps) => {
  const { mutations } = useStarlight();
  const { mutate: rename } = useMutation({
    ...mutations.nameEntry(),
    meta: { failure: "Couldn’t rename the item" },
  });
  return (
    <RenameDialog
      open={open}
      onOpenChange={onClose}
      noun={nounOf(entry)}
      value={entry.name}
      select={selectStem(entry.kind)}
      onRename={(name) =>
        rename({ projectId, directory, name, entry: entry.ref, sourceKey: entry.sourceKey })
      }
    />
  );
};

export const EntryDialogs = () => {
  const { shown: renaming, ...rename } = useRequest(renameRequest);
  const { shown: trashing, ...trash } = useRequest(trashRequest);
  return (
    <>
      {renaming ? <RenameEntryDialog request={renaming} {...rename} /> : null}
      {trashing ? <TrashDialog request={trashing} {...trash} /> : null}
    </>
  );
};
