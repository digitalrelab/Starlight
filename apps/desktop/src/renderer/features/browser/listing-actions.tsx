import { Delete02Icon, PencilEdit02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { type Entry, type EntryRef, entryReference } from "@starlight/client";
import { ContextMenu, Menu } from "@starlight/ui";
import { type ReactNode, useRef, useState } from "react";
import { FavoriteMenuItem } from "#renderer/features/favorites/favorite-controls.tsx";
import { isDeleteKey } from "#renderer/lib/list-keys.ts";
import type { SelectionStore } from "#renderer/lib/selection.ts";
import type { TrailOf } from "#renderer/features/files/contents.ts";
import { AskAgentMenuItem } from "./ask-agent.tsx";
import { itemIndexAt, listIn } from "./layouts/events.ts";
import { prepareBlueprints } from "./naming/blueprints.ts";
import { NewEntryItems, useNewEntry } from "./naming/new-entry.tsx";
import { startRenaming } from "./naming/session.ts";
import { selectedEntries, selectionId } from "./selection.ts";
import { TrashDialog } from "./trash-dialog.tsx";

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

const isLinkable = ({ kind }: Entry) => kind === "file" || kind === "directory";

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

  const confirmTrash = () => setTrashing(selectedEntries(selection, entries));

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
            <>
              <Menu.Item icon={PencilEdit02Icon} onClick={() => startRenaming(directory, folder.ref, target)}>
                Rename
              </Menu.Item>
              {isLinkable(target) ? (
                <>
                  <FavoriteMenuItem projectId={projectId} target={entryReference(target.ref)} />
                  <AskAgentMenuItem
                    projectId={projectId}
                    trailOf={trailOf}
                    readEntries={() => selectedEntries(selection, entries).filter(isLinkable)}
                  />
                </>
              ) : null}
              <Menu.Separator />
              <Menu.Item icon={Delete02Icon} onClick={confirmTrash}>
                Move to Trash
              </Menu.Item>
            </>
          ) : (
            (background ??
            (directory ? (
              <NewEntryItems pick={(blueprint) => void create({ projectId, directory, blueprint })} />
            ) : null))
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
