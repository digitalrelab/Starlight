import { MoreHorizontalIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { ComponentProps } from "react";
import { IconButton, type IconButtonProps } from "./icon-button.tsx";
import { Menu } from "./menu.tsx";

interface Props
  extends
    Pick<IconButtonProps, "label" | "size">,
    Pick<ComponentProps<typeof Menu.Popup>, "finalFocus" | "children"> {}

export const ActionsMenu = ({ finalFocus, children, ...button }: Props) => (
  <Menu.Root>
    <Menu.Trigger
      render={<IconButton icon={MoreHorizontalIcon} tooltip={false} className="shrink-0" {...button} />}
    />
    <Menu.Popup finalFocus={finalFocus}>{children}</Menu.Popup>
  </Menu.Root>
);
