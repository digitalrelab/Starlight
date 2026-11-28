import { Delete02Icon, PencilEdit02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { Entry } from "@starlight/client";
import { ContextMenu, Menu } from "@starlight/ui";
import { type KeyboardEvent, type ReactNode, useRef, useState } from "react";
import { itemIndexAt, listIn } from "./layouts/events.ts";
import { type NewEntryOptions, NewEntryItems, useNewEntry } from "./naming/new-entry-menu.tsx";
import { startRenaming } from "./naming/session.ts";
import { useNamingMenu } from "./naming/use-naming-menu.ts";
import { type SelectionStore, selectionId } from "./selection.ts";
import { TrashDialog, type Trashing } from "./trash-dialog.tsx";

interface Props extends NewEntryOptions {
  readonly selection: SelectionStore;
  readonly disabled?: boolean;
  readonly children: ReactNode;
}

const isTrashKey = (event: KeyboardEvent) =>
  (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key === "Backspace";

export const ListingActions = ({ selection, disabled, children, ...options }: Props) => {
  const { projectId, directory, entries } = options;
  const { onOpenChange, finalFocus, start } = useNamingMenu();
  const pick = useNewEntry(options);
  const [target, setTarget] = useState<Entry | null>(null);
  const [trashing, setTrashing] = useState<Trashing>({ open: false, entries: [] });
  const listing = useRef<HTMLDivElement>(null);

  const confirmTrash = () => {
    const selected = entries.filter((entry) => selection.has(selectionId(entry)));
    if (selected.length > 0) setTrashing({ open: true, entries: selected });
  };

  return (
    <>
      <ContextMenu.Root disabled={disabled} onOpenChange={onOpenChange}>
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
            if (disabled || !isTrashKey(event)) return;
            event.preventDefault();
            confirmTrash();
          }}
        >
          {children}
        </ContextMenu.Trigger>
        <ContextMenu.Popup finalFocus={finalFocus}>
          {target ? (
            <>
              <Menu.Item icon={PencilEdit02Icon} onClick={start(() => startRenaming(directory, target))}>
                Rename
              </Menu.Item>
              <Menu.Separator />
              <Menu.Item icon={Delete02Icon} onClick={confirmTrash}>
                Move to Trash
              </Menu.Item>
            </>
          ) : (
            <NewEntryItems pick={pick} start={start} label={({ label }) => `New ${label}`} />
          )}
        </ContextMenu.Popup>
      </ContextMenu.Root>
      <TrashDialog
        projectId={projectId}
        directory={directory}
        trashing={trashing}
        onOpenChange={(open) => setTrashing((current) => ({ ...current, open }))}
        finalFocus={() => listing.current && listIn(listing.current)}
      />
    </>
  );
};
