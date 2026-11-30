import { cn } from "cn";
import type { ComponentProps } from "react";

const TITLE_BOX = "min-w-0 rounded-md px-1.5 py-0.5";

export const TITLE_FIELD = cn(TITLE_BOX, "flex-initial bg-neutral field-sizing-content");

export const TitleButton = (props: Omit<ComponentProps<"button">, "type" | "className">) => (
  <button
    type="button"
    className={cn(TITLE_BOX, "flex cursor-text focus-ring hover:bg-neutral-subtle-hovered")}
    {...props}
  />
);
