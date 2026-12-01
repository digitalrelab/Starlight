import { type ComparedFile, entryKey, entryName, type ReadyComparison } from "@starlight/client";
import { Card, cn, rowStyle, ScrollArea, Tooltip } from "@starlight/ui";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useEffectEvent, useRef } from "react";
import { LineCounts } from "#renderer/features/diffs/line-counts.tsx";
import { formatCount, formatNumber } from "#renderer/lib/format.ts";
import { keepMounted } from "#renderer/lib/keep-mounted.ts";
import { baseLabel } from "./base-label.ts";
import { ComparisonTotals } from "./comparison-totals.tsx";

const ROW_HEIGHT = 48;
const OVERSCAN = 10;

const TYPES = { added: "New", modified: null, deleted: "Deleted" } as const;

interface FileRowProps {
  readonly file: ComparedFile;
  readonly current: boolean;
  readonly onOpen: () => void;
}

const FileRow = ({ file: { ref, path, type, lineTotals }, current, onOpen }: FileRowProps) => {
  const name = entryName(ref);
  const detail = [TYPES[type], path.slice(0, -name.length - 1)].filter(Boolean).join(" · ");
  return (
    <Tooltip label={path} onlyWhenCutOff onlyOnPause>
      <button
        type="button"
        aria-current={current}
        className={cn(
          rowStyle(true),
          "w-full text-left focus-visible:ring-inset focus-ring highlighted:bg-neutral-subtle-hovered",
          current && "bg-neutral-subtle-hovered",
        )}
        onClick={onOpen}
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate">{name}</span>
          {detail ? <span className="truncate text-sm text-subtle">{detail}</span> : null}
        </span>
        {lineTotals ? <LineCounts {...lineTotals} /> : null}
      </button>
    </Tooltip>
  );
};

interface Props {
  readonly comparison: ReadyComparison;
  readonly index: number;
  readonly onOpen: (file: ComparedFile) => void;
}

export const ChangedFiles = ({ comparison, index, onOpen }: Props) => {
  const { base, files, total } = comparison;
  const viewport = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: files.length,
    getScrollElement: () => viewport.current,
    estimateSize: () => ROW_HEIGHT,
    rangeExtractor: keepMounted(index),
    overscan: OVERSCAN,
  });
  const current = files[index];
  const currentKey = current && entryKey(current.ref);
  const reveal = useEffectEvent(() => virtualizer.scrollToIndex(index));
  useEffect(() => {
    if (currentKey !== undefined) reveal();
  }, [currentKey]);
  const more = total - files.length;

  return (
    <Card render={<nav aria-label="Changed files" />} className="flex min-h-0 flex-col p-1">
      <div className={cn(rowStyle(), "shrink-0 font-medium")}>
        <span className="min-w-0 flex-1 truncate">{formatCount(total, "file")}</span>
        <ComparisonTotals {...comparison} />
      </div>
      <p className="shrink-0 truncate px-2 pb-2 text-sm text-subtle">{baseLabel(base)}</p>
      <ScrollArea ref={viewport}>
        <div className="relative" style={{ height: virtualizer.getTotalSize() }}>
          {virtualizer.getVirtualItems().map(({ index: position, start }) => {
            const file = files[position];
            return file ? (
              <div
                key={entryKey(file.ref)}
                className="absolute inset-x-0 top-0"
                style={{ transform: `translateY(${start}px)` }}
              >
                <FileRow file={file} current={position === index} onOpen={() => onOpen(file)} />
              </div>
            ) : null;
          })}
        </div>
      </ScrollArea>
      {more > 0 ? (
        <p className="shrink-0 px-2 py-1.5 text-sm text-subtle">…and {formatNumber(more)} more.</p>
      ) : null}
    </Card>
  );
};
