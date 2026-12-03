import type { Reference } from "@starlight/client";
import { cn, Tooltip } from "@starlight/ui";
import { Link, type LinkOptions } from "@tanstack/react-router";
import { createContext, type MouseEvent, type ReactNode, use } from "react";
import { linkedReferenceProps } from "./linked-references.ts";

export const CHIP_ICON_SIZE = 14;

interface ChipList {
  readonly onOpen: () => void;
}

export const ChipListContext = createContext<ChipList | null>(null);

const LOOKS = {
  chip: {
    base: "inline-flex items-baseline gap-1 rounded-md px-1.5 align-baseline no-underline focus-ring [&>:is(svg,img)]:self-center",
    resolved: "bg-neutral text-default highlighted:bg-neutral-hovered",
    unresolved: "bg-neutral-subtle text-subtlest",
  },
  row: {
    base: "flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-left no-underline focus-ring",
    resolved: "text-default highlighted:bg-neutral-subtle-hovered",
    unresolved: "text-subtlest",
  },
};

export const chipStyle = cn(LOOKS.chip.base, LOOKS.chip.resolved);

export interface ChipProps {
  readonly icon: ReactNode;
  readonly label: ReactNode;
  readonly link?: LinkOptions | undefined;
  readonly unresolved?: string | undefined;
  readonly reference?: Reference | undefined;
  readonly onClick?: ((event: MouseEvent) => void) | undefined;
}

export const Chip = ({ icon, label, link, unresolved, reference, onClick }: ChipProps) => {
  const list = use(ChipListContext);
  const style = list ? LOOKS.row : LOOKS.chip;
  const hint = unresolved === label ? undefined : unresolved;
  const props = {
    ...(reference && linkedReferenceProps(reference)),
    "aria-description": hint,
    className: cn(style.base, unresolved ? style.unresolved : style.resolved),
    children: (
      <>
        {icon}
        {list ? <span className="truncate">{label}</span> : label}
      </>
    ),
  };
  const open = (event: MouseEvent) => {
    onClick?.(event);
    list?.onOpen();
  };
  const chip = link ? (
    <Link {...link} {...props} onClick={open} />
  ) : onClick ? (
    <button type="button" {...props} onClick={open} />
  ) : (
    <span {...props} />
  );
  return hint ? <Tooltip label={hint}>{chip}</Tooltip> : chip;
};
