import type { Entry } from "@starlight/client";
import { type Store, useStore } from "@starlight/store";
import { RenameDialog } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { selectStem } from "#renderer/features/files/name-field.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { type RenameRequest, renameRequest, trashRequest } from "./entry-requests.ts";
import { TrashDialog } from "./trash-dialog.tsx";

const useRequest = <Request,>(store: Store<Request | null>) => {
  const request = useStore(store);
  const [shown, setShown] = useState(request);
  if (request && request !== shown) setShown(request);
  return { shown, open: request !== null, onClose: () => store.set(null) };
};

const nounOf = ({ kind }: Entry) => {
  switch (kind) {
    case "file":
      return "file";
    case "directory":
      return "folder";
    default:
      return "item";
  }
};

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
      key={entry.ref.id}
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
