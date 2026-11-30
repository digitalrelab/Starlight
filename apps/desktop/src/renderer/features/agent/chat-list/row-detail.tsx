import { Icon, type IconProps } from "@starlight/ui";
import type { ReactNode } from "react";

export const ROW_ICON_SIZE = 12;

interface Props {
  readonly icon: IconProps["icon"];
  readonly label: string;
  readonly children?: ReactNode;
}

export const RowDetail = ({ icon, label, children }: Props) => (
  <>
    <Icon icon={icon} size={ROW_ICON_SIZE} />
    <span className="min-w-0 flex-1 truncate text-left">{label}</span>
    {children}
  </>
);
