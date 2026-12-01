import { Popover as BasePopover } from "@base-ui/react";
import type { ComponentProps } from "react";
import { cn } from "cn";
import { useFullscreenElement } from "./fullscreen.ts";
import { popupSurface } from "./popup.ts";
import { PopupScope, renderScopedPositioner } from "./popup-scope.tsx";
import { closingGuard } from "./press-key.ts";

export const Popover = (props: ComponentProps<typeof BasePopover.Root>) => (
  <PopupScope open={props.open}>
    {(actionsRef) => <BasePopover.Root {...props} actionsRef={actionsRef} />}
  </PopupScope>
);

export const PopoverTrigger = BasePopover.Trigger;

type PositionerProps = ComponentProps<typeof BasePopover.Positioner>;

export interface PopoverContentProps extends Omit<
  ComponentProps<typeof BasePopover.Popup>,
  "className" | "render"
> {
  readonly side?: PositionerProps["side"];
  readonly align?: PositionerProps["align"];
  readonly boundary?: Element | null;
  readonly className?: string;
}

export const PopoverContent = ({ side, align, boundary, className, ...props }: PopoverContentProps) => (
  <BasePopover.Portal container={useFullscreenElement()}>
    <BasePopover.Positioner
      render={renderScopedPositioner}
      side={side}
      align={align}
      sideOffset={6}
      collisionPadding={8}
      collisionBoundary={boundary ?? undefined}
      sticky={Boolean(boundary)}
      className="z-overlay"
    >
      <BasePopover.Popup
        className={cn(
          popupSurface,
          "flex max-h-(--available-height) flex-col overflow-hidden p-3 text-default",
          className,
        )}
        {...props}
        render={(popup, { open }) => <div {...popup} {...closingGuard(open)} />}
      />
    </BasePopover.Positioner>
  </BasePopover.Portal>
);
