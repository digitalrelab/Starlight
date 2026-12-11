import type { Entry, EntryRef } from "@starlight/client";
import { ContextMenu, isEditable, Menu } from "@starlight/ui";
import { type ReactNode, useRef, useState } from "react";
import { useCopyEntries } from "#renderer/features/entry-actions/copy-entries.ts";
import { EntryMenuItems, isLinkable } from "#renderer/features/entry-actions/entry-menu-items.tsx";
import { SystemMenuItems } from "#renderer/features/entry-actions/system-menu-items.tsx";
import { TrashDialog } from "#renderer/features/entry-actions/trash-dialog.tsx";
import { locationLink } from "#renderer/features/navigation/entry-links.ts";
import { OpenMenuItems } from "#renderer/features/navigation/open-menu-items.tsx";
import { isDeleteKey } from "#renderer/lib/list-keys.ts";
import type { SelectionStore } from "#renderer/lib/selection.ts";
import type { TrailOf } from "#renderer/features/files/contents.ts";
import { itemAt, listIn } from "./layouts/events.ts";
import { prepareBlueprints } from "./naming/blueprints.ts";
import { NewEntryItems, useNewEntry } from "./naming/new-entry.tsx";
import { startRenaming } from "./naming/session.ts";
import { selectedEntries, selectionId, useFollowAll } from "./selection.ts";
import { PasteMenuItem, usePasteEntries } from "./paste-entries.tsx";

interface Props {
  readonly projectId: string;
  readonly directory: EntryRef | null;
  readonly trailOf: TrailOf;
  readonly entries: ReadonlyArray<Entry>;
  readonly selection: SelectionStore;
  readonly background?: ReactNode;
  readonly onTarget?: (entry: Entry | undefined) => void;
  readonly children: ReactNode;
}

export const ListingActions = ({
  projectId,
  directory,
  trailOf,
  entries,
  selection,
  background,
  onTarget,
  children,
}: Props) => {
  const create = useNewEntry();
  const [target, setTarget] = useState<Entry | null>(null);
  const [trashing, setTrashing] = useState<ReadonlyArray<Entry>>([]);
  const listing = useRef<HTMLDivElement>(null);
  const [pasted, setPasted] = useState<ReadonlyArray<EntryRef>>([]);
  useFollowAll(selection, entries, pasted);
  const paste = usePasteEntries(projectId, setPasted);
  const copyEntries = useCopyEntries("Couldn’t copy the selection");

  const folder = target && trailOf(target).at(-1);

  const readSelected = () => selectedEntries(selection, entries);
  const confirmTrash = () => setTrashing(readSelected());

  return (
    <>
      <ContextMenu.Root
        onOpenChange={(open) => {
          if (open) prepareBlueprints();
        }}
      >
        <ContextMenu.Trigger
          ref={listing}
          render={<div className="contents" />}
          onContextMenu={(event) => {
            const hit = itemAt(event.target, entries);
            onTarget?.(hit?.item);
            if (hit && !selection.has(selectionId(hit.item)))
              selection.select(hit.index, { toggle: false, extend: false });
            setTarget(hit?.item ?? null);
          }}
          onKeyDown={(event) => {
            if (!isDeleteKey(event)) return;
            event.preventDefault();
            confirmTrash();
          }}
          onCopy={(event) => {
            const selected = readSelected();
            if (selected.length === 0 || isEditable(event.target)) return;
            event.preventDefault();
            copyEntries(selected);
          }}
          onPaste={(event) => {
            if (!directory || isEditable(event.target)) return;
            event.preventDefault();
            paste(directory);
          }}
        >
          {children}
        </ContextMenu.Trigger>
        <ContextMenu.Popup>
          {target && folder ? (
            <OpenMenuItems
              open={
                isLinkable(target)
                  ? locationLink(target, { project: projectId, directory: folder.ref })
                  : undefined
              }
            >
              <EntryMenuItems
                projectId={projectId}
                entry={target}
                trailOf={trailOf}
                readEntries={readSelected}
                onRename={() => startRenaming(directory, folder.ref, target)}
                onTrash={confirmTrash}
              />
            </OpenMenuItems>
          ) : (
            <>
              {background ??
                (directory ? (
                  <NewEntryItems pick={(blueprint) => void create({ projectId, directory, blueprint })} />
                ) : null)}
              {directory ? (
                <>
                  <Menu.Separator />
                  <PasteMenuItem directory={directory} paste={paste} />
                  <SystemMenuItems target={{ ref: directory, kind: "directory", relativePath: null }} />
                </>
              ) : null}
            </>
          )}
        </ContextMenu.Popup>
      </ContextMenu.Root>
      <TrashDialog
        projectId={projectId}
        trailOf={trailOf}
        entries={trashing}
        onClose={() => setTrashing([])}
        finalFocus={() => listing.current && listIn(listing.current)}
      />
    </>
  );
};
