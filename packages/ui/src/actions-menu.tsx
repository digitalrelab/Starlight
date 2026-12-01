import { EllipsisIcon } from "@starlight/icons";
import type { ComponentProps } from "react";
import { IconButton, type IconButtonProps } from "./icon-button.tsx";
import { Menu } from "./menu.tsx";

interface Props
  extends
    Pick<IconButtonProps, "label" | "size">,
    Pick<ComponentProps<typeof Menu.Popup>, "finalFocus" | "children"> {}

export const ActionsMenu = ({ finalFocus, children, ...button }: Props) => (
  <Menu.Root>
    <Menu.Trigger render={<IconButton icon={EllipsisIcon} tooltip={false} {...button} />} />
    <Menu.Popup finalFocus={finalFocus}>{children}</Menu.Popup>
  </Menu.Root>
);
