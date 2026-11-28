import { type Crumb, type Entry, type EntryRef, entryKey } from "@starlight/client";
import { ResizeHandle, ScrollArea } from "@starlight/ui";
import {
  Fragment,
  type KeyboardEvent,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { directoryKey } from "#renderer/features/browser/directory-search.ts";
import { DirectoryFooter } from "#renderer/features/browser/directory-footer.tsx";
import { chosenEntry, listIn } from "#renderer/features/browser/layouts/events.ts";
import { useNamingSlot } from "#renderer/features/browser/naming/use-naming-slot.tsx";
import { createSelection, selectionId, useFollow } from "#renderer/features/browser/selection.ts";
import { useDwell } from "#renderer/features/browser/use-dwell.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { Column, type PanelColumn, type PanelControls } from "./column.tsx";
import { useCachedEntries, useColumnEntries } from "./entries.ts";
import { childOf, parentOf, type Place, stepToward, usePlace } from "./place.ts";
import { PreviewColumn } from "./preview.tsx";
import { usePaneWidths } from "./widths.ts";

interface Props {
  readonly projectId: string;
  readonly projectName: string;
  readonly directory: EntryRef | null;
  readonly trail: ReadonlyArray<Crumb>;
  readonly shown: EntryRef | null;
  readonly onNavigate: (directory: EntryRef | null) => void;
  readonly onOpenFile: (directory: EntryRef, file: EntryRef) => void;
  readonly onCompose: (directory: EntryRef, file: EntryRef) => void;
}

type Landing = { readonly key: string } | "first";

interface Intent {
  readonly place: Place;
  readonly entry: Entry;
}

const columnsOf = (at: Place, rootName: string, revealed: Entry | undefined): ReadonlyArray<PanelColumn> => {
  const crumbs = [{ ref: null, name: rootName }, ...at.trail];
  const last = crumbs.length - 1;
  return [
    ...crumbs.map((crumb, depth): PanelColumn => ({
      depth,
      name: crumb.name,
      place: { directory: crumb.ref, trail: at.trail.slice(0, depth) },
      role: depth === last ? "current" : "ancestor",
      openKey: at.trail[depth] && entryKey(at.trail[depth].ref),
    })),
    ...(revealed
      ? [
          {
            depth: crumbs.length,
            name: revealed.name,
            place: childOf(at, revealed),
            role: "revealed" as const,
            openKey: undefined,
          },
        ]
      : []),
  ];
};

const useStableControls = (controls: PanelControls): PanelControls => {
  const latest = useRef(controls);
  useLayoutEffect(() => {
    latest.current = controls;
  });
  const [stable] = useState<PanelControls>(() => ({
    pick: (...args) => latest.current.pick(...args),
    open: (...args) => latest.current.open(...args),
    hover: (...args) => latest.current.hover(...args),
    compose: (...args) => latest.current.compose(...args),
    keyDown: (...args) => latest.current.keyDown(...args),
  }));
  return stable;
};

export const PanelView = ({
  projectId,
  projectName,
  directory,
  trail,
  shown,
  onNavigate,
  onOpenFile,
  onCompose,
}: Props) => {
  const { queryClient, queries, subscriptions } = useStarlight();
  const [selection] = useState(createSelection);
  const rootRef = useRef<HTMLDivElement>(null);
  const landing = useRef<Landing>(undefined);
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
  const naming = useNamingSlot(projectId, at.directory, { compose: onCompose, land: setNamed });

  const soleId = useSyncExternalStore(selection.subscribe, selection.sole);
  const sole = soleId === undefined ? undefined : current?.find((entry) => selectionId(entry) === soleId);
  const revealed = sole?.kind === "directory" ? sole : undefined;
  const preview =
    sole?.kind === "file" && at.directory ? { entry: sole, directory: at.directory } : undefined;
  const columns = columnsOf(at, projectName, revealed);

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
          ? queryClient.query(queries.fileDetails(projectId, place.directory, entry.ref))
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
    else if (entry.kind === "file" && place.directory) onOpenFile(place.directory, entry.ref);
  };

  const controls = useStableControls({
    pick: (column, index, entry, modifiers) => {
      setRepeating(false);
      if (column.role === "current") selection.select(index, modifiers);
      else move(column.place, { key: entryKey(entry.ref) });
    },
    open,
    hover: (place, entry) => dwell(entry && { place, entry }),
    compose: onCompose,
    keyDown: (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return false;
      if (event.key === "ArrowUp" || event.key === "ArrowDown") setRepeating(event.repeat);
      if (event.key === "ArrowLeft") {
        const parent = parentOf(at);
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

  const columnId = (depth: number) => `${id}column-${depth}`;
  const previewId = `${id}preview`;
  const lastPaneId = preview ? previewId : columnId(columns.length - 1);
  const focusColumn = (key: string) => {
    const column = columns.find(({ place }) => directoryKey(place.directory) === key);
    const pane = column && document.getElementById(columnId(column.depth));
    if (pane) listIn(pane)?.focus({ preventScroll: true });
  };
  const restoreFocus = useEffectEvent((key: string) => {
    if (wantsFocus.current) focusColumn(key);
    wantsFocus.current = false;
  });
  useLayoutEffect(() => restoreFocus(atKey), [atKey]);
  useLayoutEffect(() => {
    document.getElementById(lastPaneId)?.scrollIntoView({ block: "nearest", inline: "end" });
  }, [lastPaneId]);

  return (
    <div ref={rootRef} className="flex min-h-0 flex-1 flex-col">
      <ScrollArea
        orientation="horizontal"
        className="flex-1"
        viewportClassName="scroll-pr-3"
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
              <ResizeHandle controls={elementId} label="Resize column" {...width} />
            </Fragment>
          );
        })}
        {preview ? (
          <>
            <PreviewColumn
              key={selectionId(preview.entry)}
              projectId={projectId}
              elementId={previewId}
              width={widths.preview.size}
              directory={preview.directory}
              entry={preview.entry}
              defers={repeating}
              onOpen={() => open(at, preview.entry)}
              onNameEnd={(field) => {
                if (field && field === document.activeElement) focusColumn(atKey);
              }}
            />
            <ResizeHandle controls={previewId} label="Resize preview" {...widths.preview} />
          </>
        ) : null}
      </ScrollArea>
      <DirectoryFooter selection={selection} total={current?.length ?? 0} />
    </div>
  );
};
