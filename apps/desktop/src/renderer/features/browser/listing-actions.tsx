import type { Entry, EntryRef } from "@starlight/client";
import { ContextMenu, Menu } from "@starlight/ui";
import { type ReactNode, useRef, useState } from "react";
import { EntryMenuItems } from "#renderer/features/entry-actions/entry-menu-items.tsx";
import { SystemMenuItems } from "#renderer/features/entry-actions/system-menu-items.tsx";
import { TrashDialog } from "#renderer/features/entry-actions/trash-dialog.tsx";
import { isDeleteKey } from "#renderer/lib/list-keys.ts";
import type { SelectionStore } from "#renderer/lib/selection.ts";
import type { TrailOf } from "#renderer/features/files/contents.ts";
import { itemIndexAt, listIn } from "./layouts/events.ts";
import { prepareBlueprints } from "./naming/blueprints.ts";
import { NewEntryItems, useNewEntry } from "./naming/new-entry.tsx";
import { startRenaming } from "./naming/session.ts";
import { selectedEntries, selectionId } from "./selection.ts";

interface Props {
  readonly projectId: string;
  readonly directory: EntryRef | null;
  readonly trailOf: TrailOf;
  readonly entries: ReadonlyArray<Entry>;
  readonly selection: SelectionStore;
  readonly disabled?: boolean;
  readonly background?: ReactNode;
  readonly children: ReactNode;
}

export const ListingActions = ({
  projectId,
  directory,
  trailOf,
  entries,
  selection,
  disabled,
  background,
  children,
}: Props) => {
  const create = useNewEntry();
  const [target, setTarget] = useState<Entry | null>(null);
  const [trashing, setTrashing] = useState<ReadonlyArray<Entry>>([]);
  const listing = useRef<HTMLDivElement>(null);

  const folder = target && trailOf(target).at(-1);

  const readSelected = () => selectedEntries(selection, entries);
  const confirmTrash = () => setTrashing(readSelected());

  return (
    <>
      <ContextMenu.Root
        disabled={disabled}
        onOpenChange={(open) => {
          if (open) prepareBlueprints();
        }}
      >
        <ContextMenu.Trigger
          ref={listing}
          render={<div className="contents" />}
          onContextMenu={(event) => {
            if (disabled) return;
            const index = itemIndexAt(event.target);
            const entry = index === null ? undefined : entries[index];
            if (index !== null && entry && !selection.has(selectionId(entry)))
              selection.select(index, { toggle: false, extend: false });
            setTarget(entry ?? null);
          }}
          onKeyDown={(event) => {
            if (disabled || !isDeleteKey(event)) return;
            event.preventDefault();
            confirmTrash();
          }}
        >
          {children}
        </ContextMenu.Trigger>
        <ContextMenu.Popup>
          {target && folder ? (
            <EntryMenuItems
              projectId={projectId}
              entry={target}
              trailOf={trailOf}
              readEntries={readSelected}
              onRename={() => startRenaming(directory, folder.ref, target)}
              onTrash={confirmTrash}
            />
          ) : (
            <>
              {background ??
                (directory ? (
                  <NewEntryItems pick={(blueprint) => void create({ projectId, directory, blueprint })} />
                ) : null)}
              {directory ? (
                <>
                  <Menu.Separator />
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
