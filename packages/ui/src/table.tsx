import { cn } from "cn";
import type { ComponentProps, CSSProperties } from "react";
import { type Resizable, useResize } from "./resize-handle.tsx";
import { reorderColumn, reorderStyle } from "./table-reorder.ts";

export const TABLE_HEADER_HEIGHT = 32;

const sizeVar = (column: number) => `--table-column-${column}`;

const layoutOf = (columns: ReadonlyArray<number>, trailing: number) => {
  const sizes = columns.map((_, column) => `var(${sizeVar(column)})`);
  return {
    ...Object.fromEntries(columns.map((size, column) => [sizeVar(column), `${size}px`])),
    "--table-columns": [...sizes, `minmax(${trailing}px, 1fr)`].join(" "),
    "--table-width": `calc(${[...sizes, `${trailing}px`].join(" + ")})`,
  } as CSSProperties;
};

interface RootProps extends ComponentProps<"div"> {
  readonly columns: ReadonlyArray<number>;
  readonly trailing?: number;
}

const Root = ({ columns, trailing = 0, className, style, ...props }: RootProps) => (
  <div
    data-table=""
    className={cn("group/table relative min-w-[calc(var(--table-width)+--spacing(4))] px-2", className)}
    style={{ ...layoutOf(columns, trailing), ...style }}
    {...props}
  />
);

const ROW = "grid grid-cols-(--table-columns)";

const Header = ({ className, ...props }: ComponentProps<"div">) => (
  <div className="sticky top-0 z-10 -mx-2 bg-surface px-2">
    <div
      className={cn(ROW, "group/header border-b border-default text-sm text-subtle", className)}
      style={{ height: TABLE_HEADER_HEIGHT }}
      {...props}
    />
  </div>
);

const Row = ({ className, ...props }: ComponentProps<"div">) => (
  <div
    className={cn(
      ROW,
      "rounded-md hover:bg-neutral-subtle-hovered aria-selected:bg-selected aria-selected:hover:bg-selected-hovered",
      className,
    )}
    {...props}
  />
);

interface CellProps extends ComponentProps<"div"> {
  readonly column?: number;
  readonly align?: "end" | undefined;
}

const Cell = ({ column, align, className, style, ...props }: CellProps) => (
  <div
    data-column={column}
    className={cn(
      "flex min-w-0 items-center gap-2 px-2",
      "motion-safe:group-data-reordering/table:transition-[translate,opacity] motion-safe:group-data-reordering/table:duration-200",
      align === "end" && "justify-end",
      className,
    )}
    style={column === undefined ? style : { ...reorderStyle(column), ...style }}
    {...props}
  />
);

interface ResizerProps extends Resizable {
  readonly column: number;
}

const Resizer = ({ column, ...resizable }: ResizerProps) => {
  const separator = useResize(resizable, (size, handle) =>
    handle.closest<HTMLElement>("[data-table]")?.style.setProperty(sizeVar(column), `${size}px`),
  );
  return (
    <div
      {...separator}
      className="group/resizer absolute inset-y-1 -right-1.5 z-10 flex w-3 cursor-col-resize touch-none justify-center outline-none group-data-reordering/table:invisible"
    >
      <div
        className={cn(
          "h-full w-px bg-(--border-color-default) opacity-0 transition-[opacity,width,background-color] duration-150",
          "group-hover/header:opacity-100",
          "group-hover/resizer:w-0.5 group-hover/resizer:bg-(--border-color-brand)",
          "group-focus-visible/resizer:w-0.5 group-focus-visible/resizer:bg-(--border-color-brand) group-focus-visible/resizer:opacity-100",
          "group-data-dragging/resizer:w-0.5 group-data-dragging/resizer:bg-(--border-color-brand) group-data-dragging/resizer:opacity-100",
        )}
      />
    </div>
  );
};

interface HeaderCellProps extends CellProps {
  readonly column: number;
  readonly resize: Resizable;
  readonly onReorder?: ((target: number) => void) | undefined;
}

const HeaderCell = ({ column, resize, onReorder, className, children, ...props }: HeaderCellProps) => (
  <Cell
    column={column}
    data-movable={onReorder && ""}
    onPointerDown={onReorder && ((event) => reorderColumn(event, onReorder))}
    className={cn(
      "relative data-lifted:z-10 data-lifted:text-default",
      "data-lifted:before:absolute data-lifted:before:inset-x-0.5 data-lifted:before:inset-y-1 data-lifted:before:-z-10 data-lifted:before:rounded-md data-lifted:before:bg-surface-overlay data-lifted:before:shadow-float",
      className,
    )}
    {...props}
  >
    {children}
    <Resizer column={column} {...resize} />
  </Cell>
);

export const Table = { Root, Header, HeaderCell, Row, Cell };
