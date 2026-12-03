import { type Entry, entryKey } from "@starlight/client";
import { ChevronRightIcon, Icon } from "@starlight/icons";
import { Card, cn, ScrollArea } from "@starlight/ui";
import { useVirtualizer } from "@tanstack/react-virtual";
import { type KeyboardEvent, type MouseEvent, memo, type ReactElement, useLayoutEffect, useRef } from "react";
import { EntryName } from "#renderer/features/files/entry-name.tsx";
import { UnsavedMark } from "#renderer/features/files/unsaved-mark.tsx";
import { EntryIcon } from "#renderer/features/files/entry-icon.tsx";
import { KindIcon, itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import { useDirectoryMedia } from "#renderer/features/files/directory-media.ts";
import { itemIndexAt, onListKey } from "#renderer/features/browser/layouts/events.ts";
import { verticalStep } from "#renderer/lib/list-keys.ts";
import { draftOf, fieldFor, type NamingSlot } from "#renderer/features/browser/layouts/naming-slot.ts";
import { ROW_GAP } from "#renderer/features/browser/layouts/list-row.ts";
import { ListingActions } from "#renderer/features/browser/listing-actions.tsx";
import { selectionId } from "#renderer/features/browser/selection.ts";
import { dragLabel, draggedStyle } from "#renderer/features/browser/moving/marks.ts";
import { borderedDropTargetStyle, dropTargetStyle } from "#renderer/lib/drop-target.ts";
import { type ReadScope, useTrailTarget, useTransfer } from "#renderer/features/browser/moving/transfer.ts";
import type { PathStep, Place } from "#renderer/features/browser/path.ts";
import { useLatest } from "#renderer/lib/use-latest.ts";
import {
  type Modifiers,
  modifiersOf,
  type SelectionStore,
  useIsSelected,
  useRevealFocus,
} from "#renderer/lib/selection.ts";
import { useColumnEntries } from "./entries.ts";
import { useSettled } from "./use-settled.ts";

const ROW_HEIGHT = 28;
const PADDING = 6;
const COLUMN_GAP = 8;
const ROW = "absolute inset-x-1.5 top-0 flex items-center gap-2 rounded-md px-2";

export type ColumnRole = "ancestor" | "current" | "revealed";

export interface PanelColumn {
  readonly depth: number;
  readonly place: PathStep;
  readonly role: ColumnRole;
  readonly openKey: string | undefined;
}

export interface PanelControls {
  readonly pick: (column: PanelColumn, index: number, entry: Entry, modifiers: Modifiers) => void;
  readonly claim: (column: PanelColumn, entry: Entry | undefined) => void;
  readonly open: (place: Place, entry: Entry) => void;
  readonly spring: (place: Place, entry: Entry) => void;
  readonly hover: (place: Place, entry: Entry | undefined) => void;
  readonly keyDown: (event: KeyboardEvent) => boolean;
}

interface Props {
  readonly projectId: string;
  readonly elementId: string;
  readonly width: number;
  readonly column: PanelColumn;
  readonly selection: SelectionStore;
  readonly naming: NamingSlot | null;
  readonly defers: boolean;
  readonly controls: PanelControls;
}

const Notice = ({ children }: { readonly children: string }) => (
  <p className="px-3 py-2 text-subtle">{children}</p>
);

export const Column = memo(
  ({ projectId, elementId, width, column, selection, naming, defers, controls }: Props) => {
    const { place, role, openKey } = column;
    const draft = draftOf(naming);
    const isCurrent = role === "current";
    const settled = useSettled(defers);
    const { entries, isError } = useColumnEntries(projectId, place.directory, settled);
    const media = useDirectoryMedia(projectId, place.directory, settled);
    const cardRef = useRef<HTMLDivElement>(null);
    const viewportRef = useRef<HTMLDivElement>(null);
    const { directory, trail } = place;
    useTrailTarget(cardRef, trail, COLUMN_GAP);
    const trailOf = () => trail;
    const scope = useLatest({
      trailOf,
      entries: entries ?? [],
      selection,
      onSpring: (folder: Entry) => {
        if (entryKey(folder.ref) !== openKey) controls.spring(place, folder);
      },
    });
    const virtualizer = useVirtualizer({
      count: entries?.length ?? 0,
      getScrollElement: () => viewportRef.current,
      estimateSize: () => ROW_HEIGHT,
      gap: ROW_GAP,
      paddingStart: PADDING + (draft ? ROW_HEIGHT + ROW_GAP : 0),
      paddingEnd: PADDING,
      overscan: 12,
    });

    useRevealFocus(
      selection,
      (index) => virtualizer.scrollToIndex(index),
      isCurrent && entries !== undefined,
    );

    const openIndex = openKey && entries ? entries.findIndex((entry) => entryKey(entry.ref) === openKey) : -1;
    useLayoutEffect(() => {
      if (role === "ancestor" && openIndex >= 0) virtualizer.scrollToIndex(openIndex);
    }, [virtualizer, role, openIndex]);

    const hitOf = (event: MouseEvent) => {
      const index = itemIndexAt(event.target);
      const entry = index === null ? undefined : entries?.[index];
      return index !== null && entry ? { index, entry } : undefined;
    };

    const card = (
      <Card
        ref={cardRef}
        id={elementId}
        style={{ width }}
        className={cn(borderedDropTargetStyle, "flex h-full shrink-0 flex-col overflow-hidden")}
        onContextMenu={(event) => {
          if (!isCurrent) controls.claim(column, hitOf(event)?.entry);
        }}
      >
        {isError ? <Notice>Couldn’t load this folder</Notice> : null}
        {entries?.length === 0 && !draft ? <Notice>Empty folder</Notice> : null}
        <ScrollArea
          ref={viewportRef}
          role="listbox"
          aria-label={place.name}
          aria-multiselectable={isCurrent}
          tabIndex={isCurrent ? 0 : -1}
          className="flex-1"
          onKeyDown={(event) => {
            if (!isCurrent || !entries) return;
            if (controls.keyDown(event)) event.preventDefault();
            else
              onListKey(
                event,
                { entries, selection, onOpen: (entry) => controls.open(place, entry) },
                verticalStep,
              );
          }}
          onMouseDown={(event) => {
            if (!isCurrent && !hitOf(event)) event.preventDefault();
          }}
          onClick={(event) => {
            const hit = hitOf(event);
            if (hit) controls.pick(column, hit.index, hit.entry, modifiersOf(event));
          }}
          onPointerOver={(event) => controls.hover(place, hitOf(event)?.entry)}
          onPointerLeave={() => controls.hover(place, undefined)}
        >
          <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
            {draft ? (
              <div className={ROW} style={{ height: ROW_HEIGHT, transform: `translateY(${PADDING}px)` }}>
                <KindIcon kind={draft.kind} className="shrink-0" />
                {draft.field}
              </div>
            ) : null}
            {entries
              ? virtualizer.getVirtualItems().map((item) => {
                  const entry = entries[item.index];
                  if (!entry) return null;
                  const key = entryKey(entry.ref);
                  return (
                    <Row
                      key={key}
                      index={item.index}
                      start={item.start}
                      entry={entry}
                      token={media?.get(entry.fileId)?.token ?? null}
                      field={fieldFor(naming, key)}
                      isOpen={key === openKey}
                      selection={selection}
                      scope={scope}
                    />
                  );
                })
              : null}
          </div>
        </ScrollArea>
      </Card>
    );
    return directory ? (
      <ListingActions
        projectId={projectId}
        directory={directory}
        trailOf={trailOf}
        entries={entries ?? []}
        selection={selection}
      >
        {card}
      </ListingActions>
    ) : (
      card
    );
  },
);

interface RowProps {
  readonly index: number;
  readonly start: number;
  readonly entry: Entry;
  readonly token: string | null;
  readonly field: ReactElement | undefined;
  readonly isOpen: boolean;
  readonly selection: SelectionStore;
  readonly scope: ReadScope;
}

const Row = memo(({ index, start, entry, token, field, isOpen, selection, scope }: RowProps) => {
  const selected = useIsSelected(selection, selectionId(entry));
  const ref = useTransfer(entry, scope, { movable: !field, gap: ROW_GAP });
  return (
    <div
      ref={ref}
      role="option"
      aria-selected={selected}
      data-index={index}
      title={entry.name}
      className={cn(
        ROW,
        draggedStyle,
        dropTargetStyle,
        "cursor-interactive",
        selected
          ? "bg-selected hover:bg-selected-hovered"
          : isOpen
            ? "bg-neutral hover:bg-neutral-hovered"
            : "hover:bg-neutral-subtle-hovered",
        entry.hidden && "opacity-50",
      )}
      style={{ height: ROW_HEIGHT, transform: `translateY(${start}px)` }}
    >
      <span {...dragLabel} className="flex min-w-0 flex-1 items-center gap-2">
        <EntryIcon kind={itemKindOf(entry)} token={token} />
        {field ?? <EntryName entry={entry} />}
        <UnsavedMark entry={entry} />
      </span>
      {entry.kind === "directory" ? (
        <Icon icon={ChevronRightIcon} size={14} className="shrink-0 text-subtlest" />
      ) : null}
    </div>
  );
});
