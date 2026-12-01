import { Icon, type IconProps } from "@starlight/icons";
import type { ReactNode } from "react";

interface Props {
  readonly icon?: IconProps["icon"];
  readonly iconLabel?: string;
  readonly color?: string;
  readonly label: ReactNode;
  readonly notice?: { readonly label: string; readonly color: string } | undefined;
}

export const RowDetail = ({ icon, iconLabel, color, label, notice }: Props) => (
  <>
    {icon && !notice ? (
      <Icon icon={icon} size={12} className={color} role={iconLabel && "img"} aria-label={iconLabel} />
    ) : null}
    <span className="min-w-0 flex-1 truncate text-left">
      {notice ? (
        <span aria-hidden>
          <span className={notice.color}>{notice.label}</span>
          {" · "}
        </span>
      ) : null}
      {label}
    </span>
  </>
);
