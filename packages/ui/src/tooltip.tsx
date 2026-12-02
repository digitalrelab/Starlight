import { Tooltip as BaseTooltip } from "@base-ui/react";
import type { ReactElement, ReactNode } from "react";
import { cn } from "cn";
import { hasCutOffText } from "./cut-off-text.ts";
import { Kbd, type Shortcut } from "./kbd.tsx";
import { useFullscreenElement } from "./fullscreen.ts";
import { popupSurface, scaleMotion } from "./popup.ts";
import { SteadyPositioner } from "./steady.tsx";

export const TooltipProvider = BaseTooltip.Provider;

const LOOKS = {
  label: cn(
    scaleMotion,
    "flex max-w-80 origin-(--transform-origin) items-center gap-2 rounded-md bg-surface-overlay px-2 py-1 text-sm wrap-anywhere whitespace-pre-line text-default shadow-overlay",
  ),
  card: cn(popupSurface, "w-72 p-3 text-default"),
};

interface PopupProps {
  readonly open: boolean | undefined;
  readonly anchor?: Element | undefined;
  readonly side?: "top" | "right" | "bottom" | "left" | undefined;
  readonly look?: keyof typeof LOOKS;
  readonly instant?: boolean | undefined;
  readonly children: ReactNode;
}

export const TooltipPopup = ({
  open,
  anchor,
  side = "top",
  look = "label",
  instant = false,
  children,
}: PopupProps) => (
  <BaseTooltip.Portal container={useFullscreenElement()}>
    <BaseTooltip.Positioner
      render={(props, state) => <SteadyPositioner {...props} open={open ?? state.open} />}
      anchor={anchor}
      side={side}
      sideOffset={6}
      className="z-tooltip"
    >
      <BaseTooltip.Popup
        className={cn(LOOKS[look], "data-[instant]:transition-none", instant && "transition-none")}
      >
        {children}
      </BaseTooltip.Popup>
    </BaseTooltip.Positioner>
  </BaseTooltip.Portal>
);

interface Props extends Pick<PopupProps, "side"> {
  readonly label: ReactNode;
  readonly onlyWhenCutOff?: boolean;
  readonly shortcut?: Shortcut | undefined;
  readonly open?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly closeOnClick?: boolean;
  readonly children: ReactElement;
}

export const Tooltip = ({
  label,
  onlyWhenCutOff = false,
  shortcut,
  side,
  open,
  onOpenChange,
  closeOnClick,
  children,
}: Props) => (
  <BaseTooltip.Root
    disabled={label === undefined}
    open={open}
    onOpenChange={(next, details) => {
      if (next && onlyWhenCutOff && !(details.trigger && hasCutOffText(details.trigger))) details.cancel();
      else onOpenChange?.(next);
    }}
  >
    <BaseTooltip.Trigger
      data-tooltip={label === undefined ? undefined : ""}
      closeOnClick={closeOnClick}
      render={children}
    />
    <TooltipPopup open={open} side={side}>
      {label}
      {shortcut ? <Kbd shortcut={shortcut} /> : null}
    </TooltipPopup>
  </BaseTooltip.Root>
);
