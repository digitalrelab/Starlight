import { Icon, type IconProps } from "@starlight/icons";
import { isValidElement, type ReactElement } from "react";

export type Glyph = IconProps["icon"] | ReactElement;

export const renderGlyph = (glyph: Glyph) => (isValidElement(glyph) ? glyph : <Icon icon={glyph} />);
