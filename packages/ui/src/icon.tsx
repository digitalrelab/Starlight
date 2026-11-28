import { HugeiconsIcon, type HugeiconsIconProps, type IconSvgElement } from "@hugeicons/react";
import { cn } from "cn";
import { isValidElement, type ReactElement } from "react";

export type IconProps = HugeiconsIconProps;

export type Glyph = IconSvgElement | ReactElement;

export const Icon = ({ size = 16, className, ...props }: IconProps) => (
  <HugeiconsIcon size={size} className={cn("shrink-0", className)} {...props} />
);

export const renderGlyph = (glyph: Glyph) => (isValidElement(glyph) ? glyph : <Icon icon={glyph} />);
