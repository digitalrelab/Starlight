import { cn } from "cn";

export const dialogRowsInset = "px-[calc(var(--spacing-dialog)-var(--spacing-dialog-row))]";

export const dialogRows = cn("flex flex-col gap-0.5 pb-2", dialogRowsInset);

const row = "flex h-11 w-full shrink-0 items-center gap-3 rounded-md px-dialog-row text-left outline-none";

export const dialogRow = cn(
  row,
  "highlighted:wash-neutral-subtle-hovered focus-visible:ring-2 focus-visible:ring-selected focus-visible:ring-inset",
);

export const dialogOption = cn(row, "scroll-my-2 data-highlighted:wash-neutral-subtle-hovered");
