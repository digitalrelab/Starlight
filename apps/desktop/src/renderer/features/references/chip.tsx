import { cn } from "@starlight/ui";
import { Link, type LinkOptions } from "@tanstack/react-router";
import { createContext, type MouseEvent, type ReactNode, use } from "react";

export const CHIP_ICON_SIZE = 14;

export const ChipLook = createContext<"chip" | "row">("chip");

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
  readonly onClick?: ((event: MouseEvent) => void) | undefined;
}

export const Chip = ({ icon, label, link, unresolved, onClick }: ChipProps) => {
  const look = use(ChipLook);
  const style = LOOKS[look];
  const props = {
    title: unresolved,
    className: cn(style.base, unresolved ? style.unresolved : style.resolved),
    onClick,
    children: (
      <>
        {icon}
        {look === "row" ? <span className="truncate">{label}</span> : label}
      </>
    ),
  };
  if (link) return <Link {...link} {...props} />;
  return onClick ? <button type="button" {...props} /> : <span {...props} />;
};
