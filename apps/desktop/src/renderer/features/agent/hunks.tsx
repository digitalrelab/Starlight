import type { Hunk } from "@starlight/client";
import { cn, ScrollArea } from "@starlight/ui";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useRef } from "react";

const LINE_HEIGHT = 20;
const EDGE_SPACE = 16;
const OVERSCAN = 20;

const LOOKS = new Map([
  ["+", { symbol: "+", line: "bg-success", mark: "text-success" }],
  ["-", { symbol: "−", line: "bg-danger", mark: "text-danger" }],
]);

interface Row {
  readonly line: string;
  readonly startsHunk: boolean;
}

const Rows = ({ rows }: { readonly rows: ReadonlyArray<Row> }) => {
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
    <ScrollArea ref={viewport} className="h-full">
      <div
        className="relative font-mono text-sm leading-5 select-text"
        style={{ height: virtualizer.getTotalSize() }}
      >
        {virtualizer.getVirtualItems().map(({ index, key, start }) => {
          const row = rows[index];
          if (!row) return null;
          const look = LOOKS.get(row.line.charAt(0));
          return (
            <div
              key={key}
              ref={virtualizer.measureElement}
              data-index={index}
              className={cn("absolute inset-x-0 top-0", row.startsHunk && "pt-3")}
              style={{ transform: `translateY(${start}px)` }}
            >
              {row.startsHunk ? <div className="mb-3 border-t border-default" /> : null}
              <div className={cn("flex min-h-5 pr-4", look?.line)}>
                <span className={cn("w-9 shrink-0 text-center select-none", look?.mark)}>{look?.symbol}</span>
                <span className="min-w-0 wrap-anywhere whitespace-pre-wrap">{row.line.slice(1)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </ScrollArea>
  );
};

export const Hunks = ({ hunks }: { readonly hunks: ReadonlyArray<Hunk> }) => (
  <Rows
    rows={hunks.flatMap((lines, hunkIndex) =>
      lines.map((line, lineIndex) => ({ line, startsHunk: hunkIndex > 0 && lineIndex === 0 })),
    )}
  />
);
