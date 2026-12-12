import type { Entry } from "@starlight/client";
import { useStore } from "@starlight/store";
import { RenameDialog } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { selectStem } from "#renderer/features/files/name-field.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { type RenameRequest, renameRequest, trashRequest } from "./entry-requests.ts";
import { TrashDialog } from "./trash-dialog.tsx";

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

const RenameEntryDialog = () => {
  const { mutations } = useStarlight();
  const request = useStore(renameRequest);
  const [shown, setShown] = useState<RenameRequest | null>(request);
  if (request && request !== shown) setShown(request);
  const { mutate: rename } = useMutation({
    ...mutations.nameEntry(),
    meta: { failure: "Couldn’t rename the item" },
  });
  if (!shown) return null;
  const { projectId, directory, entry } = shown;
  return (
    <RenameDialog
      key={entry.ref.id}
      open={request !== null}
      onOpenChange={() => renameRequest.set(null)}
      noun={nounOf(entry)}
      value={entry.name}
      select={selectStem(entry.kind)}
      onRename={(name) =>
        rename({ projectId, directory, name, entry: entry.ref, sourceKey: entry.sourceKey })
      }
    />
  );
};

const TrashEntriesDialog = () => {
  const request = useStore(trashRequest);
  return (
    <TrashDialog
      projectId={request?.projectId ?? ""}
      trailOf={request?.trailOf ?? (() => [])}
      entries={request?.entries ?? []}
      onClose={() => trashRequest.set(null)}
      finalFocus={request?.finalFocus}
    />
  );
};

export const EntryDialogs = () => (
  <>
    <RenameEntryDialog />
    <TrashEntriesDialog />
  </>
);
