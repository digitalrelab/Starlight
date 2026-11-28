import { cn } from "cn";
import type { ComponentProps, CSSProperties } from "react";
import { type Resizable, useResize } from "./resize-handle.tsx";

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
    className={cn("relative flex min-w-[calc(var(--table-width)+--spacing(4))] flex-col px-2", className)}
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
  readonly align?: "end" | undefined;
}

const Cell = ({ align, className, ...props }: CellProps) => (
  <div
    className={cn("flex min-w-0 items-center gap-2 px-2", align === "end" && "justify-end", className)}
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
      className="group/resizer absolute inset-y-1 -right-1.5 z-10 flex w-3 cursor-col-resize touch-none justify-center outline-none"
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
}

const HeaderCell = ({ column, resize, className, children, ...props }: HeaderCellProps) => (
  <Cell className={cn("relative", className)} {...props}>
    {children}
    <Resizer column={column} {...resize} />
  </Cell>
);

export const Table = { Root, Header, HeaderCell, Row, Cell };
