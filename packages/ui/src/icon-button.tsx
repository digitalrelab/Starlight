import { mergeProps, useRender } from "@base-ui/react";
import { cn } from "cn";
import { type Glyph, renderGlyph } from "./icon.tsx";
import type { Shortcut } from "./kbd.tsx";
import { Tooltip } from "./tooltip.tsx";

const sizes = { sm: "size-6", md: "size-control" } as const;

export interface IconButtonProps extends useRender.ComponentProps<"button"> {
  readonly icon: Glyph;
  readonly pressedIcon?: Glyph | undefined;
  readonly label: string;
  readonly shortcut?: Shortcut | undefined;
  readonly size?: keyof typeof sizes | undefined;
  readonly bare?: boolean | undefined;
}

export const IconButton = ({
  icon,
  pressedIcon,
  label,
  shortcut,
  size = "md",
  bare = false,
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
          "inline-flex items-center justify-center rounded-full text-subtle focus-ring",
          sizes[size],
          "not-aria-pressed:highlighted:text-default aria-[current=page]:text-default",
          bare ? "transition-colors" : "highlighted:bg-neutral-subtle-hovered",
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
  return (
    <Tooltip label={label} shortcut={shortcut}>
      {element}
    </Tooltip>
  );
};
