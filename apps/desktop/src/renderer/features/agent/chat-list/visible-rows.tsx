import { useVirtualizer } from "@tanstack/react-virtual";
import { type ComponentProps, type ReactNode, useRef, useState } from "react";
import { keepMounted } from "#renderer/lib/keep-mounted.ts";
import { glideId, useGlide } from "#renderer/lib/use-glide.ts";
import { useScrollMargin } from "#renderer/lib/use-scroll-margin.ts";

const GAP = 1;
const OVERSCAN = 10;

interface ListRow {
  readonly key: string;
  readonly height: number;
  readonly spaceAbove?: number;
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
    estimateSize: (index) => {
      const row = rows[index];
      return row ? row.height + (row.spaceAbove ?? 0) : 0;
    },
    rangeExtractor: keepMounted(rows.findIndex(({ key }) => key === focused)),
    gap: GAP,
    scrollMargin,
    overscan: OVERSCAN,
  });
  useGlide(list);

  return (
    <div ref={list} className="relative" style={{ height: virtualizer.getTotalSize() }} {...props}>
      {virtualizer.getVirtualItems().map(({ index, key, end }) => {
        const row = rows[index];
        return row ? (
          <div
            key={key}
            className="absolute inset-x-0 flex flex-col justify-end"
            style={{ top: end - row.height - scrollMargin, height: row.height }}
            onFocus={() => setFocused(row.key)}
            {...glideId(row.key)}
          >
            {row.content}
          </div>
        ) : null;
      })}
    </div>
  );
};
