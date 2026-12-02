import { entryKey } from "@starlight/client";
import { cn, ScrollArea, Table, TABLE_HEADER_HEIGHT } from "@starlight/ui";
import { useVirtualizer } from "@tanstack/react-virtual";
import { memo, useRef } from "react";
import { KindIcon } from "#renderer/features/files/kind-icon.tsx";
import { useLoadMore } from "#renderer/features/files/contents.ts";
import { SortHeader } from "#renderer/features/browser/sort-controls.tsx";
import { type ItemProps, listProps, useItem } from "#renderer/features/browser/layouts/events.ts";
import { verticalStep } from "#renderer/lib/list-keys.ts";
import { draggedStyle } from "#renderer/features/browser/moving/marks.ts";
import { dropTargetStyle } from "#renderer/lib/drop-target.ts";
import { ROW_GAP } from "#renderer/features/browser/layouts/list-row.ts";
import { draftOf, fieldFor } from "#renderer/features/browser/layouts/naming-slot.ts";
import type { LayoutProps } from "#renderer/features/browser/layouts/types.ts";
import { useRevealFocus } from "#renderer/lib/selection.ts";
import { ColumnMenu } from "./column-menu.tsx";
import { type TableColumn, useTableColumns } from "./columns.tsx";

const ROW_HEIGHT = 32;
const GUTTER = 4;
const MENU_COLUMN_WIDTH = 40;

export const TableLayout = ({ contents, sort, selection, naming, scope, onHover, onOpen }: LayoutProps) => {
  const { entries, media, locationOf } = contents;
  const draft = draftOf(naming);
  const columns = useTableColumns();
  const scrollRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: entries.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    gap: ROW_GAP,
    paddingStart: GUTTER + (draft ? ROW_HEIGHT + ROW_GAP : 0),
    paddingEnd: GUTTER,
    scrollMargin: TABLE_HEADER_HEIGHT,
    scrollPaddingStart: TABLE_HEADER_HEIGHT,
    overscan: 16,
  });

  useLoadMore(virtualizer.range?.endIndex ?? 0, contents);

  useRevealFocus(selection, (index) => virtualizer.scrollToIndex(index));

  const bodyHeight = Math.max(
    virtualizer.getTotalSize(),
    (virtualizer.scrollRect?.height ?? 0) - TABLE_HEADER_HEIGHT,
  );

  return (
    <ScrollArea ref={scrollRef} orientation="both" fadeInset={TABLE_HEADER_HEIGHT} className="flex-1">
      <Table.Root columns={columns.map(({ width }) => width)} trailing={MENU_COLUMN_WIDTH}>
        <Table.Header>
          {columns.map((column, index) => (
            <Table.HeaderCell
              key={column.key}
              column={index}
              align={column.align}
              resize={column.resize}
              onReorder={column.onReorder}
            >
              {column.sort ? (
                <SortHeader sort={sort} field={column.sort} align={column.align} />
              ) : (
                <span className="truncate">{column.label}</span>
              )}
            </Table.HeaderCell>
          ))}
          <Table.Cell align="end">
            <ColumnMenu />
          </Table.Cell>
        </Table.Header>
        <div
          {...listProps({ entries, selection, onOpen }, verticalStep)}
          className="relative outline-none"
          style={{ height: bodyHeight }}
        >
          {draft ? (
            <Table.Row
              className="absolute inset-x-0 top-0"
              style={{ height: ROW_HEIGHT, transform: `translateY(${GUTTER}px)` }}
            >
              <Table.Cell>
                <KindIcon kind={draft.kind} className="shrink-0" />
                {draft.field}
              </Table.Cell>
            </Table.Row>
          ) : null}
          {virtualizer.getVirtualItems().map((row) => {
            const entry = entries[row.index];
            if (!entry) return null;
            const key = entryKey(entry.ref);
            return (
              <Row
                key={key}
                index={row.index}
                entry={entry}
                columns={columns}
                token={media?.get(entry.fileId)?.token ?? null}
                location={locationOf?.(entry)}
                field={fieldFor(naming, key)}
                start={row.start - TABLE_HEADER_HEIGHT}
                selection={selection}
                scope={scope}
                onHover={onHover}
              />
            );
          })}
        </div>
      </Table.Root>
    </ScrollArea>
  );
};

interface RowProps extends ItemProps {
  readonly columns: ReadonlyArray<TableColumn>;
  readonly token: string | null;
  readonly start: number;
}

const Row = memo(({ columns, token, start, ...item }: RowProps) => {
  const { entry, location, field } = item;
  const { props } = useItem(item, ROW_GAP);
  return (
    <Table.Row
      {...props}
      className={cn(draggedStyle, dropTargetStyle, "absolute inset-x-0 top-0", entry.hidden && "opacity-50")}
      style={{ height: ROW_HEIGHT, transform: `translateY(${start}px)` }}
    >
      {columns.map((column, position) => (
        <Table.Cell key={column.key} column={position} align={column.align}>
          {column.render(entry, { token, location, field })}
        </Table.Cell>
      ))}
    </Table.Row>
  );
});
