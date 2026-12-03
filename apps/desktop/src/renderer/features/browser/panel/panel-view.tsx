import { type Crumb, type Entry, type EntryRef, entryKey, type Project } from "@starlight/client";
import { ResizeHandle, ScrollArea, useDwell } from "@starlight/ui";
import {
  Fragment,
  type KeyboardEvent,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { directoryKey } from "#renderer/features/navigation/directory-search.ts";
import { DirectoryFooter } from "#renderer/features/browser/directory-footer.tsx";
import { chosenEntry, listIn } from "#renderer/features/browser/layouts/events.ts";
import { type PathStep, pathOf, type Place } from "#renderer/features/browser/path.ts";
import { useNaming } from "#renderer/features/browser/naming/session.ts";
import { useNamingSlot } from "#renderer/features/browser/naming/use-naming-slot.tsx";
import { selectionId, useFollow } from "#renderer/features/browser/selection.ts";
import { useDoubleClick } from "#renderer/features/browser/use-double-click.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { useLatest } from "#renderer/lib/use-latest.ts";
import { createSelection, useSoleSelected } from "#renderer/lib/selection.ts";
import { Column, type PanelColumn, type PanelControls } from "./column.tsx";
import { OverviewColumn } from "./detail/overview.tsx";
import { PreviewColumn } from "./detail/preview.tsx";
import { useCachedEntries, useColumnEntries } from "./entries.ts";
import { childOf, stepToward, usePlace } from "./place.ts";
import { usePaneWidths } from "./widths.ts";

interface Props {
  readonly project: Project;
  readonly directory: EntryRef | null;
  readonly trail: ReadonlyArray<Crumb>;
  readonly shown: EntryRef | null;
  readonly initialSelection: EntryRef | null;
  readonly onNavigate: (directory: EntryRef | null) => void;
  readonly onOpenFile: (file: EntryRef) => void;
}

type Landing = { readonly key: string } | "first";

interface Intent {
  readonly place: Place;
  readonly entry: Entry;
}

const columnsOf = (
  path: ReadonlyArray<PathStep>,
  revealed: PathStep | undefined,
): ReadonlyArray<PanelColumn> => {
  const current = path.length - 1;
  return [...path, ...(revealed ? [revealed] : [])].map((place, depth) => {
    const next = path[depth + 1];
    return {
      depth,
      place,
      role: depth === current ? "current" : depth < current ? "ancestor" : "revealed",
      openKey: next && directoryKey(next.directory),
    };
  });
};

const useStableControls = (controls: PanelControls): PanelControls => {
  const latest = useLatest(controls);
  const [stable] = useState<PanelControls>(() => ({
    pick: (...args) => latest().pick(...args),
    claim: (...args) => latest().claim(...args),
    open: (...args) => latest().open(...args),
    spring: (...args) => latest().spring(...args),
    hover: (...args) => latest().hover(...args),
    keyDown: (...args) => latest().keyDown(...args),
  }));
  return stable;
};

export const PanelView = ({
  project,
  directory,
  trail,
  shown,
  initialSelection,
  onNavigate,
  onOpenFile,
}: Props) => {
  const projectId = project.id;
  const { queryClient, queries, subscriptions } = useStarlight();
  const [selection] = useState(createSelection);
  const rootRef = useRef<HTMLDivElement>(null);
  const landing = useRef<Landing | undefined>(
    initialSelection ? { key: entryKey(initialSelection) } : undefined,
  );
  const wantsFocus = useRef(false);
  const [repeating, setRepeating] = useState(false);
  const cached = useCachedEntries(projectId);
  const widths = usePaneWidths();
  const id = useId();

  const holdsFocus = () => rootRef.current?.contains(document.activeElement) ?? false;

  const { at, go } = usePlace({ directory, trail }, onNavigate, (arrival, previous) => {
    const step = stepToward(previous, arrival);
    landing.current = step && { key: entryKey(step.ref) };
    wantsFocus.current = holdsFocus();
  });
  const atKey = directoryKey(at.directory);

  const { entries: current } = useColumnEntries(projectId, at.directory);

  const settle = (entries: ReadonlyArray<Entry>) => {
    const land = landing.current;
    landing.current = undefined;
    const target =
      land === "first" ? entries[0] : land && entries.find(({ ref }) => entryKey(ref) === land.key);
    if (target) selection.follow(selectionId(target));
  };
  const settleCurrent = useEffectEvent((entries: ReadonlyArray<Entry>) => settle(entries));
  useLayoutEffect(() => {
    selection.setItems(current?.map(selectionId) ?? []);
    if (current) settleCurrent(current);
  }, [selection, current]);

  useFollow(selection, current, shown);
  const [named, setNamed] = useState<EntryRef | null>(null);
  useFollow(selection, current, named);
  const naming = useNamingSlot(projectId, at.directory, useNaming(at.directory), current, setNamed);

  const soleId = useSoleSelected(selection);
  const sole = soleId === undefined ? undefined : current?.find((entry) => selectionId(entry) === soleId);
  const revealed = sole?.kind === "directory" ? sole : undefined;
  const preview =
    sole?.kind === "file" && at.directory ? { entry: sole, directory: at.directory } : undefined;
  const path = pathOf(project, at.trail);
  const columns = columnsOf(path, revealed && childOf(at, revealed));

  const previewKey = preview ? directoryKey(preview.directory) : "";
  const subscribeMedia = useEffectEvent(() =>
    preview ? subscriptions.media(projectId, preview.directory) : undefined,
  );
  useEffect(() => (previewKey ? subscribeMedia() : undefined), [previewKey]);

  const prefetch = ({ place, entry }: Intent) => {
    const query =
      entry.kind === "directory"
        ? queryClient.query(queries.entries(projectId, entry.ref))
        : entry.kind === "file" && place.directory
          ? queryClient.query(queries.fileDetails(projectId, place.directory, entry))
          : undefined;
    void query?.catch(() => undefined);
  };
  const dwell = useDwell(prefetch);
  const dwellAround = useDwell((index: number) => {
    for (const entry of current?.slice(Math.max(0, index - 1), index + 2) ?? [])
      prefetch({ place: at, entry });
  });
  const onFocus = useEffectEvent((index: number) => dwellAround(index));
  useEffect(() => selection.subscribeFocus((index) => onFocus(index)), [selection]);

  const move = (place: Place, land?: Landing) => {
    wantsFocus.current = holdsFocus();
    const entries = cached(place.directory);
    selection.setItems(entries?.map(selectionId) ?? []);
    landing.current = land;
    if (entries) settle(entries);
    go(place);
  };

  const open = (place: Place, entry: Entry) => {
    if (entry.kind === "directory") move(childOf(place, entry), "first");
    else if (entry.kind === "file") onOpenFile(entry.ref);
  };

  const doubleClick = useDoubleClick<Intent>(({ place, entry }) => open(place, entry));

  const claim = (column: PanelColumn, entry: Entry | undefined) => {
    if (column.role === "current") return;
    const key = entry ? entryKey(entry.ref) : column.openKey;
    move(column.place, key ? { key } : undefined);
  };

  const controls = useStableControls({
    pick: (column, index, entry, modifiers) => {
      doubleClick.remember({ place: column.place, entry });
      setRepeating(false);
      if (column.role === "current") selection.select(index, modifiers);
      else claim(column, entry);
    },
    claim,
    open,
    spring: (place, entry) => move(childOf(place, entry)),
    hover: (place, entry) => dwell(entry && { place, entry }),
    keyDown: (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return false;
      if (event.key === "ArrowUp" || event.key === "ArrowDown") setRepeating(event.repeat);
      if (event.key === "ArrowLeft") {
        const parent = path.at(-2);
        if (parent) move(parent, { key: directoryKey(at.directory) });
      } else if (event.key === "ArrowRight") {
        if (revealed && cached(revealed.ref)?.length !== 0) move(childOf(at, revealed), "first");
      } else if (event.key === " ") {
        const entry = current && chosenEntry({ entries: current, selection });
        if (entry?.kind === "file") open(at, entry);
      } else return false;
      return true;
    },
  });

  const directoryName = at.trail.at(-1)?.name ?? project.name;
  const columnId = (depth: number) => `${id}column-${depth}`;
  const detailId = `${id}detail`;
  const detailWidth = widths.detail.size;
  const slotWidth = Math.max(detailWidth, widths.column(path.length).size);
  const slotRef = useRef<HTMLDivElement>(null);
  const paneAt = (key: string) => {
    const column = columns.find(({ place }) => directoryKey(place.directory) === key);
    return column && document.getElementById(columnId(column.depth));
  };
  const listAt = (key: string) => {
    const pane = paneAt(key);
    return pane && listIn(pane);
  };
  const onArrival = useEffectEvent((key: string) => {
    slotRef.current?.scrollIntoView({ block: "nearest", inline: "end" });
    paneAt(key)?.scrollIntoView({ block: "nearest", inline: "nearest" });
    if (wantsFocus.current) listAt(key)?.focus({ preventScroll: true });
    wantsFocus.current = false;
  });
  useLayoutEffect(() => onArrival(atKey), [atKey]);

  return (
    <div ref={rootRef} {...doubleClick.handlers} className="flex min-h-0 flex-1 flex-col">
      <ScrollArea
        orientation="horizontal"
        className="flex-1"
        viewportClassName="scroll-pl-3"
        contentClassName="flex h-full p-3 pr-1"
      >
        {columns.map((column) => {
          const elementId = columnId(column.depth);
          const width = widths.column(column.depth);
          return (
            <Fragment key={directoryKey(column.place.directory)}>
              <Column
                projectId={projectId}
                elementId={elementId}
                width={width.size}
                column={column}
                selection={selection}
                naming={column.role === "current" ? naming : null}
                defers={column.role === "revealed" && repeating}
                controls={controls}
              />
              <ResizeHandle controls={elementId} label={`Resize ${column.place.name} column`} {...width} />
              {column.role === "current" ? (
                <div className="relative">
                  <div
                    ref={slotRef}
                    className="pointer-events-none absolute box-content h-px pr-3"
                    style={{ width: slotWidth }}
                  />
                </div>
              ) : null}
            </Fragment>
          );
        })}
        {revealed ? null : (
          <>
            {preview ? (
              <PreviewColumn
                key={selectionId(preview.entry)}
                projectId={projectId}
                elementId={detailId}
                width={detailWidth}
                directory={preview.directory}
                directoryName={directoryName}
                entry={preview.entry}
                defers={repeating}
                onOpen={() => open(at, preview.entry)}
                finalFocus={() => listAt(atKey)}
              />
            ) : (
              <OverviewColumn
                key={atKey}
                projectId={projectId}
                elementId={detailId}
                width={detailWidth}
                directory={at.directory}
                directoryName={directoryName}
                entries={current}
                selection={selection}
              />
            )}
            <ResizeHandle controls={detailId} label="Resize details" {...widths.detail} />
          </>
        )}
      </ScrollArea>
      <DirectoryFooter
        projectId={projectId}
        directory={at.directory}
        selection={selection}
        total={current?.length ?? 0}
      />
    </div>
  );
};
