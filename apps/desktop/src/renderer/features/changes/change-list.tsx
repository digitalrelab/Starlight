import { type ChangeType, fileKindOf } from "@starlight/client";
import { cn, Collapsible, ScrollArea } from "@starlight/ui";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useEffectEvent, useRef } from "react";
import { KindIcon } from "#renderer/features/files/kind-icon.tsx";
import { formatNumber } from "#renderer/lib/format.ts";
import type { ChangeRow } from "./change-tree.ts";

const ROW_HEIGHT = 28;
const INDENT = 16;
const OVERSCAN = 10;

const LABELS: Readonly<Record<ChangeType, { readonly text: string; readonly className?: string } | null>> = {
  added: { text: "Added" },
  modified: null,
  deleted: { text: "Deleted" },
  conflicted: { text: "Conflict", className: "text-warning" },
};

interface RowProps {
  readonly row: ChangeRow;
  readonly shown: boolean;
  readonly onShow: (path: string) => void;
  readonly onToggle: (folder: string) => void;
}

const Row = ({ row, shown, onShow, onToggle }: RowProps) => {
  const look = cn(
    "group flex size-full items-center gap-2 rounded-md pr-2 text-left select-none focus-ring",
    shown ? "bg-selected text-selected" : "hover:bg-neutral-subtle-hovered",
  );
  const style = { paddingLeft: 8 + row.depth * INDENT };
  if (row._tag === "Folder") {
    return (
      <button
        type="button"
        aria-expanded={row.open}
        data-panel-open={row.open || undefined}
        title={row.path || undefined}
        className={look}
        style={style}
        onClick={() => onToggle(row.path)}
      >
        <Collapsible.Indicator />
        <span className="min-w-0 truncate">{row.name}</span>
        <span className="ml-auto shrink-0 text-sm text-subtle tabular-nums">{formatNumber(row.total)}</span>
      </button>
    );
  }
  const { path, type, isFolder } = row.change;
  const label = isFolder ? { text: "New folder" } : LABELS[type];
  return (
    <button
      type="button"
      aria-current={shown || undefined}
      title={path}
      className={look}
      style={style}
      onClick={() => onShow(path)}
    >
      <KindIcon kind={isFolder ? "folder" : fileKindOf(row.name)} />
      <span className="min-w-0 truncate">{row.name}</span>
      {label ? (
        <span className={cn("ml-auto shrink-0 text-sm text-subtle", label.className)}>{label.text}</span>
      ) : null}
    </button>
  );
};

interface Props extends Pick<RowProps, "onShow" | "onToggle"> {
  readonly rows: ReadonlyArray<ChangeRow>;
  readonly shown: string | undefined;
}

export const ChangeList = ({ rows, shown, ...handlers }: Props) => {
  const viewport = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => viewport.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: OVERSCAN,
  });
  const isShown = (row: ChangeRow) => row._tag === "Change" && row.change.path === shown;

  const scrollToShown = useEffectEvent(() => {
    const index = rows.findIndex(isShown);
    if (index >= 0) virtualizer.scrollToIndex(index);
  });
  useEffect(() => scrollToShown(), [shown]);

  return (
    <ScrollArea ref={viewport} className="flex-1" contentClassName="px-2 pb-2">
      <div className="relative" style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map(({ index, start, size }) => {
          const row = rows[index];
          return row ? (
            <div
              key={row._tag === "Folder" ? `${row.path}/` : row.change.path}
              className="absolute inset-x-0"
              style={{ top: start, height: size }}
            >
              <Row row={row} shown={isShown(row)} {...handlers} />
            </div>
          ) : null;
        })}
      </div>
    </ScrollArea>
  );
};
