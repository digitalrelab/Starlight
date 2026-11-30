import { cn, ScrollArea, ScrollAreaContentObserver, type ScrollAreaProps } from "@starlight/ui";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useRef } from "react";
import { spansOf } from "./changed-words.ts";
import { type DiffHunk, type DiffRow, rowsOf } from "./rows.ts";

const LINE_HEIGHT = 20;
const EDGE_SPACE = 16;
const OVERSCAN = 20;

const LOOKS = new Map([
  ["+", { symbol: "+", line: "bg-success", mark: "text-success", word: "bg-success-emphasis" }],
  ["-", { symbol: "−", line: "bg-danger", mark: "text-danger", word: "bg-danger-emphasis" }],
]);

interface RowProps {
  readonly row: DiffRow;
  readonly digits: number;
}

const Row = ({ row: { line, block, number, startsHunk }, digits }: RowProps) => {
  const look = LOOKS.get(line.mark);
  return (
    <>
      {startsHunk ? <div className="mb-3 border-t border-default" /> : null}
      <div className={cn("flex min-h-5 pr-4", look?.line)}>
        {number !== null ? (
          <span
            className="ml-3 shrink-0 text-right text-subtlest tabular-nums select-none"
            style={{ width: `${digits}ch` }}
          >
            {number}
          </span>
        ) : null}
        <span className={cn("w-9 shrink-0 text-center select-none", look?.mark)}>{look?.symbol}</span>
        <span className="min-w-0 wrap-anywhere whitespace-pre-wrap">
          {spansOf(line, block).map(({ text, changed }, position) =>
            changed ? (
              <span key={position} className={cn("rounded-xs box-decoration-clone", look?.word)}>
                {text}
              </span>
            ) : (
              text
            ),
          )}
        </span>
      </div>
    </>
  );
};

type ViewportProps = Pick<ScrollAreaProps, "contentClassName">;

interface RowsProps extends ViewportProps {
  readonly rows: ReadonlyArray<DiffRow>;
  readonly digits: number;
}

const Rows = ({ rows, digits, ...props }: RowsProps) => {
  const viewport = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => viewport.current,
    estimateSize: () => LINE_HEIGHT,
    paddingStart: EDGE_SPACE,
    paddingEnd: EDGE_SPACE,
    overscan: OVERSCAN,
  });

  return (
    <ScrollArea ref={viewport} className="h-full" observeContent={false} {...props}>
      <div
        className="relative font-mono text-sm leading-5 select-text"
        style={{ height: virtualizer.getTotalSize() }}
      >
        <ScrollAreaContentObserver />
        {virtualizer.getVirtualItems().map(({ index, key, start }) => {
          const row = rows[index];
          return row ? (
            <div
              key={key}
              ref={virtualizer.measureElement}
              data-index={index}
              className={cn("absolute inset-x-0 top-0", row.startsHunk && "pt-3")}
              style={{ transform: `translateY(${start}px)` }}
            >
              <Row row={row} digits={digits} />
            </div>
          ) : null;
        })}
      </div>
    </ScrollArea>
  );
};

interface Props extends ViewportProps {
  readonly hunks: ReadonlyArray<DiffHunk>;
}

export const DiffView = ({ hunks, ...props }: Props) => {
  const rows = rowsOf(hunks);
  const digits = String(rows.reduce((highest, { number }) => Math.max(highest, number ?? 0), 0)).length;
  return <Rows rows={rows} digits={digits} {...props} />;
};
