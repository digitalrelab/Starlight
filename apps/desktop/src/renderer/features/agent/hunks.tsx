import type { Hunk } from "@starlight/client";
import { cn, ScrollArea } from "@starlight/ui";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useRef } from "react";

const LINE_HEIGHT = 20;
const EDGE_SPACE = 16;
const OVERSCAN = 20;

const MARKS = {
  "+": { symbol: "+", line: "bg-success", mark: "text-success" },
  "-": { symbol: "−", line: "bg-danger", mark: "text-danger" },
} as const;

const markOf = (line: string) => {
  switch (line[0]) {
    case "+":
    case "-":
      return MARKS[line[0]];
    default:
      return undefined;
  }
};

interface Row {
  readonly line: string;
  readonly starts: boolean;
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
          const mark = markOf(row.line);
          return (
            <div
              key={key}
              ref={virtualizer.measureElement}
              data-index={index}
              className={cn("absolute inset-x-0 top-0", row.starts && "pt-3")}
              style={{ transform: `translateY(${start}px)` }}
            >
              {row.starts ? <div className="mb-3 border-t border-default" /> : null}
              <div className={cn("flex min-h-5 pr-4", mark?.line)}>
                <span className={cn("w-9 shrink-0 text-center select-none", mark?.mark)}>{mark?.symbol}</span>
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
    rows={hunks.flatMap((lines, hunk) =>
      lines.map((line, index) => ({ line, starts: hunk > 0 && index === 0 })),
    )}
  />
);
