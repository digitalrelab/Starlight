import { Icon, type IconProps } from "@starlight/ui";
import type { ReactNode } from "react";

const ICON_SIZE = 14;

export interface StepLook {
  readonly icon: IconProps["icon"];
  readonly color?: string;
}

interface Props {
  readonly as?: "div" | "span";
  readonly look: StepLook;
  readonly children: ReactNode;
}

export const StepLine = ({ as: Line = "div", look: { icon, color = "text-subtlest" }, children }: Props) => (
  <Line className="flex gap-2 chat-text">
    <span className="flex h-lh shrink-0 items-center">
      <Icon icon={icon} size={ICON_SIZE} className={color} />
    </span>
    {children}
  </Line>
);
