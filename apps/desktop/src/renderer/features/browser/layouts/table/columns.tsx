import type { Entry } from "@starlight/client";
import { useStore } from "@starlight/store";
import type { Resizable } from "@starlight/ui";
import { clamp } from "@starlight/ui";
import type { ReactElement, ReactNode } from "react";
import { EntryIcon } from "#renderer/features/files/entry-icon.tsx";
import { PlacedName } from "#renderer/features/files/entry-name.tsx";
import { UnsavedMark } from "#renderer/features/files/unsaved-mark.tsx";
import { itemKindOf, kindLabelOf } from "#renderer/features/files/kind-icon.tsx";
import { dragLabel } from "#renderer/features/browser/moving/marks.ts";
import type { SortField } from "#renderer/features/browser/sorting.ts";
import { formatDate, formatSize } from "#renderer/lib/format.ts";
import { defineStored, json } from "#renderer/lib/storage.ts";

const MAX_WIDTH = 640;

interface CellContext {
  readonly token: string | null;
  readonly location: string | undefined;
  readonly field: ReactElement | undefined;
}

interface ColumnDefinition {
  readonly label: string;
  readonly width: number;
  readonly min: number;
  readonly align?: "end" | undefined;
  readonly sort?: SortField;
  readonly pinned?: true;
  readonly render: (entry: Entry, context: CellContext) => ReactNode;
}

const DETAIL = "truncate text-subtle tabular-nums";

const definitions = {
  name: {
    label: "Name",
    width: 320,
    min: 160,
    sort: "name",
    pinned: true,
    render: (entry, { token, location, field }) => (
      <span {...dragLabel} className="flex min-w-0 items-center gap-2">
        <EntryIcon kind={itemKindOf(entry)} token={token} />
        {field ?? <PlacedName name={entry.name} location={location} />}
        <UnsavedMark entry={entry} />
      </span>
    ),
  },
  kind: {
    label: "Kind",
    width: 128,
    min: 64,
    render: (entry) => <span className={DETAIL}>{kindLabelOf(itemKindOf(entry))}</span>,
  },
  size: {
    label: "Size",
    width: 96,
    min: 64,
    align: "end",
    sort: "size",
    render: (entry) => (
      <span className={DETAIL}>{entry.kind === "directory" ? "—" : formatSize(entry.size)}</span>
    ),
  },
  modified: {
    label: "Modified",
    width: 176,
    min: 64,
    sort: "modified",
    render: (entry) => <span className={DETAIL}>{formatDate(entry.modifiedAt)}</span>,
  },
} satisfies Record<string, ColumnDefinition>;

export type ColumnKey = keyof typeof definitions;

export const columnDefinitions: Readonly<Record<ColumnKey, ColumnDefinition>> = definitions;

const columnKeys = Object.keys(definitions) as ReadonlyArray<ColumnKey>;

const pinnedColumns = columnKeys.filter((key) => columnDefinitions[key].pinned);

export const optionalColumns = columnKeys.filter((key) => !columnDefinitions[key].pinned);

interface ColumnState {
  readonly order: ReadonlyArray<ColumnKey>;
  readonly hidden: ReadonlyArray<ColumnKey>;
  readonly widths: Readonly<Partial<Record<ColumnKey, number>>>;
}

const DEFAULT_STATE: ColumnState = { order: [], hidden: ["kind"], widths: {} };

const isOptional = (value: unknown): value is ColumnKey => optionalColumns.some((key) => key === value);

const isKey = (value: unknown): value is ColumnKey => columnKeys.some((key) => key === value);

const toColumnState = (value: unknown): ColumnState => {
  if (typeof value !== "object" || value === null) return DEFAULT_STATE;
  const { order, hidden, widths } = value as Record<string, unknown>;
  return {
    order: Array.isArray(order) ? order.filter(isOptional) : DEFAULT_STATE.order,
    hidden: Array.isArray(hidden) ? hidden.filter(isOptional) : DEFAULT_STATE.hidden,
    widths:
      typeof widths === "object" && widths !== null
        ? Object.fromEntries(
            Object.entries(widths).filter(([key, width]) => isKey(key) && typeof width === "number"),
          )
        : {},
  };
};

const columnState = defineStored("table.columns", json(toColumnState), DEFAULT_STATE);

const resize = (key: ColumnKey, width: number | null) => {
  const { widths, ...state } = columnState.get();
  const { [key]: _reset, ...kept } = widths;
  columnState.set({ ...state, widths: width === null ? kept : { ...kept, [key]: width } });
};

const arranged = (order: ReadonlyArray<ColumnKey>) => [...new Set([...order, ...optionalColumns])];

const reorder = (key: ColumnKey, target: ColumnKey) => {
  const { order, ...state } = columnState.get();
  const keys = arranged(order);
  columnState.set({
    ...state,
    order: keys.toSpliced(keys.indexOf(key), 1).toSpliced(keys.indexOf(target), 0, key),
  });
};

export const toggleColumn = (key: ColumnKey) => {
  const { hidden, ...state } = columnState.get();
  columnState.set({
    ...state,
    hidden: hidden.includes(key) ? hidden.filter((each) => each !== key) : [...hidden, key],
  });
};

export interface TableColumn extends ColumnDefinition {
  readonly key: ColumnKey;
  readonly resize: Resizable;
  readonly onReorder: ((target: number) => void) | undefined;
}

const columnOf = (
  key: ColumnKey,
  stored: number | undefined,
  shown: ReadonlyArray<ColumnKey>,
): TableColumn => {
  const definition = columnDefinitions[key];
  const width = clamp(stored ?? definition.width, definition.min, MAX_WIDTH);
  return {
    ...definition,
    key,
    width,
    resize: {
      label: `Resize ${definition.label} column`,
      size: width,
      min: definition.min,
      max: MAX_WIDTH,
      onResize: (width) => resize(key, width),
      onReset: () => resize(key, null),
    },
    onReorder: definition.pinned
      ? undefined
      : (index) => {
          const target = shown[index];
          if (target) reorder(key, target);
        },
  };
};

export const useTableColumns = () => {
  const { order, hidden, widths } = useStore(columnState);
  const shown = [...pinnedColumns, ...arranged(order)].filter((key) => !hidden.includes(key));
  return shown.map((key) => columnOf(key, widths[key], shown));
};

export const useHiddenColumns = () => useStore(columnState).hidden;
