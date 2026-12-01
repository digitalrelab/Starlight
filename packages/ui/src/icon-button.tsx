import { mergeProps, useRender } from "@base-ui/react";
import { cn } from "cn";
import { type Glyph, renderGlyph } from "./glyph.tsx";
import type { Shortcut } from "./kbd.tsx";
import { Tooltip } from "./tooltip.tsx";

const sizes = { sm: "size-6", md: "size-control" } as const;

export interface IconButtonProps extends useRender.ComponentProps<"button"> {
  readonly icon: Glyph;
  readonly pressedIcon?: Glyph | undefined;
  readonly label: string;
  readonly shortcut?: Shortcut | undefined;
  readonly size?: keyof typeof sizes;
  readonly tooltip?: boolean;
}

export const IconButton = ({
  icon,
  pressedIcon,
  label,
  shortcut,
  size = "md",
  tooltip = true,
  render,
  className,
  ...props
}: IconButtonProps) => {
  const element = useRender({
    render,
    defaultTagName: "button",
    props: mergeProps<"button">(
      {
        "aria-label": label,
        className: cn(
          "inline-flex shrink-0 items-center justify-center rounded-full text-subtle focus-ring",
          sizes[size],
          "highlighted:bg-neutral-subtle-hovered not-aria-pressed:highlighted:text-default aria-[current=page]:text-default",
          pressedIcon
            ? "aria-pressed:text-default"
            : "aria-pressed:bg-selected aria-pressed:text-selected aria-pressed:highlighted:bg-selected-hovered",
          className,
        ),
        children: renderGlyph(pressedIcon && props["aria-pressed"] === true ? pressedIcon : icon),
      },
      props,
    ),
  });
  return tooltip ? (
    <Tooltip label={label} shortcut={shortcut}>
      {element}
    </Tooltip>
  ) : (
    element
  );
};
