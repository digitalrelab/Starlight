import { defaultRangeExtractor, useVirtualizer } from "@tanstack/react-virtual";
import { type ComponentProps, type ReactNode, useRef, useState } from "react";
import { glideId, useGlide } from "#renderer/lib/use-glide.ts";
import { useScrollMargin } from "#renderer/lib/use-scroll-margin.ts";

const GAP = 1;
const OVERSCAN = 10;

interface ListRow {
  readonly key: string;
  readonly height: number;
  readonly glides: boolean;
  readonly content: ReactNode;
}

interface Props extends Omit<ComponentProps<"div">, "children"> {
  readonly rows: ReadonlyArray<ListRow>;
  readonly viewport: HTMLElement | null;
}

const useItemKey = (rows: ReadonlyArray<ListRow>) => {
  "use memo";
  return (index: number) => rows[index]?.key ?? index;
};

export const VisibleRows = ({ rows, viewport, ...props }: Props) => {
  const list = useRef<HTMLDivElement>(null);
  const scrollMargin = useScrollMargin(viewport, list);
  const [focused, setFocused] = useState<string>();
  const getItemKey = useItemKey(rows);
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => viewport,
    getItemKey,
    estimateSize: (index) => rows[index]?.height ?? 0,
    rangeExtractor: (range) => {
      const shown = defaultRangeExtractor(range);
      const kept = rows.findIndex(({ key }) => key === focused);
      return kept < 0 || shown.includes(kept) ? shown : [...shown, kept].toSorted((a, b) => a - b);
    },
    gap: GAP,
    scrollMargin,
    overscan: OVERSCAN,
  });
  useGlide(list);

  return (
    <div ref={list} className="relative" style={{ height: virtualizer.getTotalSize() }} {...props}>
      {virtualizer.getVirtualItems().map(({ index, key, start, size }) => {
        const row = rows[index];
        return row ? (
          <div
            key={key}
            className="absolute inset-x-0 flex flex-col justify-end"
            style={{ top: start - scrollMargin, height: size }}
            onFocus={() => setFocused(row.key)}
            {...(row.glides ? glideId(row.key) : {})}
          >
            {row.content}
          </div>
        ) : null;
      })}
    </div>
  );
};
