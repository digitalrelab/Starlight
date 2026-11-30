import { cn } from "@starlight/ui";

export const CHIP_ICON_SIZE = 14;

export const chip = (unresolved: boolean) =>
  cn(
    "inline-flex items-baseline gap-1 rounded-md px-1.5 align-baseline no-underline focus-ring [&>:is(svg,img)]:self-center",
    unresolved ? "bg-neutral-subtle text-subtlest" : "bg-neutral text-default highlighted:bg-neutral-hovered",
  );
