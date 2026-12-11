import type { Entry, EntryRef } from "@starlight/client";
import { PasteIcon } from "@starlight/icons";
import { ContextMenu, isEditable, Menu } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useRef, useState } from "react";
import { EntryMenuItems } from "#renderer/features/entry-actions/entry-menu-items.tsx";
import { SystemMenuItems } from "#renderer/features/entry-actions/system-menu-items.tsx";
import { TrashDialog } from "#renderer/features/entry-actions/trash-dialog.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { isDeleteKey } from "#renderer/lib/list-keys.ts";
import type { SelectionStore } from "#renderer/lib/selection.ts";
import type { TrailOf } from "#renderer/features/files/contents.ts";
import { itemAt, listIn } from "./layouts/events.ts";
import { prepareBlueprints } from "./naming/blueprints.ts";
import { NewEntryItems, useNewEntry } from "./naming/new-entry.tsx";
import { startRenaming } from "./naming/session.ts";
import { selectedEntries, selectionId } from "./selection.ts";
import { usePasteEntries } from "./use-paste-entries.ts";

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
  const { queries } = useStarlight();
  const create = useNewEntry();
  const [target, setTarget] = useState<Entry | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [trashing, setTrashing] = useState<ReadonlyArray<Entry>>([]);
  const listing = useRef<HTMLDivElement>(null);
  const paste = usePasteEntries(projectId);
  const { data: pastable } = useQuery({
    ...queries.clipboardEntries(),
    enabled: menuOpen && !target && directory !== null,
  });

  const folder = target && trailOf(target).at(-1);

  const readSelected = () => selectedEntries(selection, entries);
  const confirmTrash = () => setTrashing(readSelected());

  return (
    <>
      <ContextMenu.Root
        onOpenChange={(open) => {
          setMenuOpen(open);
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
                  <Menu.Item icon={PasteIcon} disabled={!pastable?.length} onClick={() => paste(directory)}>
                    Paste
                  </Menu.Item>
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
