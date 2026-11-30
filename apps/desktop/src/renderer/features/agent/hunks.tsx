import type { Hunk } from "@starlight/client";
import { cn, ScrollArea, ScrollAreaContentObserver } from "@starlight/ui";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useRef } from "react";
import { type HighlightedLine, withChangedWords } from "./changed-words.ts";

const LINE_HEIGHT = 20;
const EDGE_SPACE = 16;
const OVERSCAN = 20;

const LOOKS = new Map([
  ["+", { symbol: "+", line: "bg-success", mark: "text-success", word: "bg-success-emphasis" }],
  ["-", { symbol: "−", line: "bg-danger", mark: "text-danger", word: "bg-danger-emphasis" }],
]);

interface Row extends HighlightedLine {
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
    <ScrollArea ref={viewport} className="h-full" observeContent={false}>
      <div
        className="relative font-mono text-sm leading-5 select-text"
        style={{ height: virtualizer.getTotalSize() }}
      >
        <ScrollAreaContentObserver />
        {virtualizer.getVirtualItems().map(({ index, key, start }) => {
          const row = rows[index];
          if (!row) return null;
          const look = LOOKS.get(row.mark);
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
                <span className="min-w-0 wrap-anywhere whitespace-pre-wrap">
                  {row.spans.map(({ text, changed }, position) =>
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
            </div>
          );
        })}
      </div>
    </ScrollArea>
  );
};

export const Hunks = ({ hunks }: { readonly hunks: ReadonlyArray<Hunk> }) => (
  <Rows
    rows={hunks.flatMap((hunk, hunkIndex) =>
      withChangedWords(hunk).map((line, lineIndex) => ({
        ...line,
        startsHunk: hunkIndex > 0 && lineIndex === 0,
      })),
    )}
  />
);
