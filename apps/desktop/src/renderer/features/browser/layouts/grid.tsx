import { type Entry, entryKey, type Media } from "@starlight/client";
import { clamp, ScrollArea } from "@starlight/ui";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useLayoutEffect, useRef, useState } from "react";
import { useLoadMore } from "#renderer/features/files/contents.ts";
import { useElementWidth } from "#renderer/lib/use-element-width.ts";
import { useRevealFocus } from "#renderer/lib/selection.ts";
import { listProps } from "./events.ts";
import type { Step } from "#renderer/lib/list-keys.ts";
import { dropLeading, justify, nearestInRow, shelve, stack } from "./rows.ts";
import { KindIcon } from "#renderer/features/files/kind-icon.tsx";
import { CHIP_GAP, DraftChip, FolderChip, TILE_CHROME, TILE_INSET, Tile, tileRenditionUrl } from "./tile.tsx";
import { draftOf, fieldFor } from "./naming-slot.ts";
import type { LayoutProps } from "./types.ts";
import { useRenditionsAhead } from "#renderer/features/files/use-rendition.ts";
import type { MediaByFile } from "#renderer/features/files/directory-media.ts";

const TARGET_ROW_HEIGHT = 200;
const MAX_ROW_HEIGHT = 320;
const GUTTER = 12;
const SECTION_GAP = 16;
const TILE_GAP = 4;
const CHIP_HEIGHT = 40;
const CHIP_MIN_WIDTH = 200;
const MIN_ASPECT = 0.5;
const MAX_ASPECT = 3;
const ICON_TILE_ASPECT = 1;
const AHEAD_ROWS = 10;

const leadingFolders = (entries: ReadonlyArray<Entry>) => {
  let count = 0;
  while (entries[count]?.kind === "directory") count++;
  return count;
};

const aspectOf = (media: Media | undefined) =>
  media ? clamp(media.thumbnail.width / media.thumbnail.height, MIN_ASPECT, MAX_ASPECT) : ICON_TILE_ASPECT;

const gridLayout = (width: number, folderCount: number, aspects: Float64Array, drafting: boolean) => {
  const inner = Math.max(0, width - GUTTER * 2);
  const lead = drafting ? 1 : 0;
  const slots = shelve(folderCount + lead, {
    width: inner,
    minWidth: CHIP_MIN_WIDTH,
    height: CHIP_HEIGHT,
    gap: CHIP_GAP,
  });
  const shelf = dropLeading(slots, lead);
  const tiles = justify(aspects.subarray(folderCount), {
    width: inner + TILE_INSET * 2,
    targetHeight: TARGET_ROW_HEIGHT,
    maxHeight: MAX_ROW_HEIGHT,
    gap: TILE_GAP,
    chrome: TILE_CHROME,
  });
  const paddingStart = shelf.rows.length > 0 ? GUTTER : GUTTER - TILE_INSET;
  return {
    ...stack(shelf, GUTTER, tiles, GUTTER - TILE_INSET, SECTION_GAP - TILE_INSET),
    folderCount,
    draftSlot:
      drafting && slots.width.length > 0
        ? { top: paddingStart, left: GUTTER + slots.left[0]!, width: slots.width[0]! }
        : null,
    paddingStart,
    paddingEnd: tiles.rows.length > 0 ? GUTTER - TILE_INSET : GUTTER,
    measured: width > 0,
  };
};

const createGridLayout = () => {
  let previous:
    | {
        width: number;
        drafting: boolean;
        entries: ReadonlyArray<Entry>;
        media: MediaByFile;
        aspects: Float64Array;
        layout: ReturnType<typeof gridLayout>;
      }
    | undefined;
  return (width: number, entries: ReadonlyArray<Entry>, media: MediaByFile, drafting: boolean) => {
    const last = previous;
    const sameFrame = last && last.width === width && last.drafting === drafting;
    if (sameFrame && last.entries === entries && last.media === media) return last.layout;
    const folderCount = leadingFolders(entries);
    const aspect = (entry: Entry) => aspectOf(media.get(entry.fileId));
    if (
      sameFrame &&
      last.layout.folderCount === folderCount &&
      last.aspects.length === entries.length &&
      entries.every((entry, index) => Object.is(aspect(entry), last.aspects[index]))
    ) {
      last.entries = entries;
      last.media = media;
      return last.layout;
    }
    const aspects = Float64Array.from(entries, aspect);
    const layout = gridLayout(width, folderCount, aspects, drafting);
    previous = { width, entries, media, drafting, aspects, layout };
    return layout;
  };
};

const useTilesAhead = (
  layout: ReturnType<typeof gridLayout>,
  entries: ReadonlyArray<Entry>,
  media: MediaByFile,
  firstRow: number,
  lastRow: number,
) =>
  useRenditionsAhead(
    layout.rows.slice(Math.max(0, firstRow - AHEAD_ROWS), lastRow + AHEAD_ROWS + 1).flatMap((row) =>
      entries.slice(row.start, row.end).flatMap((entry, offset) => {
        const found = media.get(entry.fileId);
        return found ? [tileRenditionUrl(found, layout.width[row.start + offset] ?? 0, row.height)] : [];
      }),
    ),
  );

interface GridProps extends LayoutProps {
  readonly media: MediaByFile;
}

const Grid = ({ contents, media, selection, naming, scope, onHover, onOpen }: GridProps) => {
  const { entries, locationOf } = contents;
  const draft = draftOf(naming);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [layoutFor] = useState(createGridLayout);
  const layout = layoutFor(useElementWidth(scrollRef), entries, media, draft !== null);

  const virtualizer = useVirtualizer({
    count: layout.rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: (index) => {
      const row = layout.rows[index];
      return row ? row.height + (index < layout.rows.length - 1 ? row.gap : 0) : 0;
    },
    paddingStart: layout.paddingStart,
    paddingEnd: layout.paddingEnd,
    overscan: 3,
  });

  useLayoutEffect(() => {
    virtualizer.measure();
  }, [virtualizer, layout]);

  const range = virtualizer.range;
  useLoadMore(layout.rows[range?.endIndex ?? 0]?.end ?? 0, contents);

  useTilesAhead(layout, entries, media, range?.startIndex ?? 0, range?.endIndex ?? 0);

  useRevealFocus(
    selection,
    (index) => {
      const row = layout.rowOf[index];
      if (row !== undefined) virtualizer.scrollToIndex(row);
    },
    layout.measured,
  );

  const vertical = (from: number, direction: 1 | -1) => {
    const row = layout.rows[(layout.rowOf[from] ?? 0) + direction];
    return row ? nearestInRow(layout, row, (layout.left[from] ?? 0) + (layout.width[from] ?? 0) / 2) : from;
  };

  const step: Step = (from, key) => {
    if (key === "ArrowRight") return from + 1;
    if (key === "ArrowLeft") return from - 1;
    if (key === "ArrowDown") return vertical(from, 1);
    if (key === "ArrowUp") return vertical(from, -1);
    return undefined;
  };

  return (
    <ScrollArea ref={scrollRef} {...listProps({ entries, selection, onOpen }, step)} className="flex-1">
      <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
        {draft && layout.draftSlot ? (
          <DraftChip {...layout.draftSlot} height={CHIP_HEIGHT}>
            <KindIcon kind={draft.kind} className="shrink-0" />
            {draft.field}
          </DraftChip>
        ) : null}
        {virtualizer.getVirtualItems().flatMap((item) => {
          const row = layout.rows[item.index];
          if (!row) return [];
          const visible = !!range && item.index >= range.startIndex && item.index <= range.endIndex;
          return entries.slice(row.start, row.end).map((entry, offset) => {
            const index = row.start + offset;
            const key = entryKey(entry.ref);
            const cell = {
              index,
              entry,
              top: item.start,
              left: layout.left[index] ?? 0,
              width: layout.width[index] ?? 0,
              height: row.height,
              location: locationOf?.(entry),
              field: fieldFor(naming, key),
              selection,
              scope,
              onHover,
            };
            return index < layout.folderCount ? (
              <FolderChip key={key} {...cell} />
            ) : (
              <Tile key={key} {...cell} media={media.get(entry.fileId)} visible={visible} />
            );
          });
        })}
      </div>
    </ScrollArea>
  );
};

export const GridLayout = (props: LayoutProps) => {
  const { media } = props.contents;
  return media ? <Grid media={media} {...props} /> : <div className="flex-1" />;
};
