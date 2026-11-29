import { cn } from "cn";

export const CornerDot = ({ className }: { readonly className: string }) => (
  <span
    className={cn(
      "pointer-events-none absolute top-0.5 right-0.5 size-2 rounded-full ring-2 ring-(--background-color-surface-sunken)",
      className,
    )}
  />
);
