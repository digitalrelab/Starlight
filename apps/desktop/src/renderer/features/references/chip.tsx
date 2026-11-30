import { cn } from "@starlight/ui";
import { Link, type LinkOptions } from "@tanstack/react-router";
import type { MouseEvent, ReactNode } from "react";

export const CHIP_ICON_SIZE = 14;

export interface ChipProps {
  readonly icon: ReactNode;
  readonly label: ReactNode;
  readonly link?: LinkOptions | undefined;
  readonly unresolved?: string | undefined;
  readonly onClick?: ((event: MouseEvent) => void) | undefined;
}

export const Chip = ({ icon, label, link, unresolved, onClick }: ChipProps) => {
  const props = {
    title: unresolved,
    className: cn(
      "inline-flex items-baseline gap-1 rounded-md px-1.5 align-baseline no-underline focus-ring [&>:is(svg,img)]:self-center",
      unresolved
        ? "bg-neutral-subtle text-subtlest"
        : "bg-neutral text-default highlighted:bg-neutral-hovered",
    ),
    onClick,
    children: (
      <>
        {icon}
        {label}
      </>
    ),
  };
  if (link) return <Link {...link} {...props} />;
  return onClick ? <button type="button" {...props} /> : <span {...props} />;
};
