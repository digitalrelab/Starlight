import { Icon, type IconProps } from "@starlight/ui";
import type { ReactNode } from "react";

export const ROW_ICON_SIZE = 12;

interface Props {
  readonly icon: IconProps["icon"];
  readonly iconLabel?: string;
  readonly color?: string | undefined;
  readonly label: ReactNode;
  readonly children?: ReactNode;
}

export const RowDetail = ({ icon, iconLabel, color, label, children }: Props) => (
  <>
    <Icon
      icon={icon}
      size={ROW_ICON_SIZE}
      className={color}
      {...(iconLabel ? { role: "img", "aria-label": iconLabel } : {})}
    />
    <span className="min-w-0 flex-1 truncate text-left">{label}</span>
    {children}
  </>
);
