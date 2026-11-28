import { Popover as BasePopover } from "@base-ui/react";
import { type ComponentProps, useRef } from "react";
import { cn } from "cn";
import { useFullscreenElement } from "./fullscreen.ts";
import { popupSurface } from "./popup.ts";
import { OpenPopup, PopupActions } from "./popups.ts";

export const Popover = (props: ComponentProps<typeof BasePopover.Root>) => {
  const actions = useRef<BasePopover.Root.Actions>(null);
  return (
    <PopupActions value={actions}>
      <BasePopover.Root actionsRef={actions} {...props} />
    </PopupActions>
  );
};

export const PopoverTrigger = BasePopover.Trigger;

type PositionerProps = ComponentProps<typeof BasePopover.Positioner>;

export interface PopoverContentProps extends Omit<ComponentProps<typeof BasePopover.Popup>, "className"> {
  readonly side?: PositionerProps["side"];
  readonly align?: PositionerProps["align"];
  readonly className?: string;
}

export const PopoverContent = ({ side, align, className, ...props }: PopoverContentProps) => (
  <BasePopover.Portal container={useFullscreenElement()}>
    <OpenPopup />
    <BasePopover.Positioner
      side={side}
      align={align}
      sideOffset={6}
      collisionPadding={8}
      className="z-overlay"
    >
      <BasePopover.Popup
        className={cn(
          popupSurface,
          "flex max-h-(--available-height) flex-col overflow-hidden p-3 text-default",
          className,
        )}
        {...props}
      />
    </BasePopover.Positioner>
  </BasePopover.Portal>
);
