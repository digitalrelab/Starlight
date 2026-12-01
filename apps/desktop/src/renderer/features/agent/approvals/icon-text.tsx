import { Icon, type IconProps } from "@starlight/icons";
import { cn } from "@starlight/ui";
import type { ReactNode } from "react";

const ICON_SIZE = 14;

interface Props {
  readonly icon: IconProps["icon"];
  readonly className?: string;
  readonly children: ReactNode;
}

export const IconText = ({ icon, className, children }: Props) => (
  <p className={cn("flex gap-1.5 text-subtle", className)}>
    <span className="flex h-lh shrink-0 items-center">
      <Icon icon={icon} size={ICON_SIZE} />
    </span>
    <span className="min-w-0 wrap-anywhere">{children}</span>
  </p>
);
