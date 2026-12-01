import { Tooltip as BaseTooltip } from "@base-ui/react";
import type { ReactElement, ReactNode } from "react";
import { cn } from "cn";
import { Kbd, type Shortcut } from "./kbd.tsx";
import { useFullscreenElement } from "./fullscreen.ts";
import { scaleMotion } from "./popup.ts";
import { SteadyPositioner } from "./steady.tsx";

export const TooltipProvider = BaseTooltip.Provider;

const PAUSE_MS = 1000;

const isCutOff = (element: Element) =>
  element.scrollWidth > element.clientWidth && getComputedStyle(element).textOverflow === "ellipsis";

const hasCutOffText = (trigger: Element | undefined) =>
  trigger !== undefined && [trigger, ...trigger.querySelectorAll("*")].some(isCutOff);

interface Props {
  readonly label: ReactNode;
  readonly onlyWhenCutOff?: boolean;
  readonly onlyOnPause?: boolean;
  readonly shortcut?: Shortcut | undefined;
  readonly side?: "top" | "right" | "bottom" | "left";
  readonly open?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly closeOnClick?: boolean;
  readonly children: ReactElement;
}

export const Tooltip = ({
  label,
  onlyWhenCutOff = false,
  onlyOnPause = false,
  shortcut,
  side = "top",
  open,
  onOpenChange,
  closeOnClick,
  children,
}: Props) => {
  const staysClosed = ({ reason, trigger }: BaseTooltip.Root.ChangeEventDetails) =>
    (onlyOnPause && reason === "trigger-focus") || (onlyWhenCutOff && !hasCutOffText(trigger));
  const tooltip = (
    <BaseTooltip.Root
      disabled={label === undefined}
      disableHoverablePopup={onlyOnPause}
      open={open}
      onOpenChange={(next, details) => {
        if (next && staysClosed(details)) details.cancel();
        else onOpenChange?.(next);
      }}
    >
      <BaseTooltip.Trigger closeOnClick={closeOnClick} render={children} />
      <BaseTooltip.Portal container={useFullscreenElement()}>
        <BaseTooltip.Positioner
          render={(props, state) => <SteadyPositioner {...props} open={open ?? state.open} />}
          side={side}
          sideOffset={6}
          className="z-tooltip"
        >
          <BaseTooltip.Popup
            className={cn(
              scaleMotion,
              "flex max-w-80 origin-(--transform-origin) items-center gap-2 rounded-md bg-surface-overlay px-2 py-1 text-sm wrap-anywhere whitespace-pre-line text-default shadow-overlay data-[instant]:transition-none",
            )}
          >
            {label}
            {shortcut ? <Kbd shortcut={shortcut} /> : null}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
  return onlyOnPause ? (
    <TooltipProvider delay={PAUSE_MS} timeout={0}>
      {tooltip}
    </TooltipProvider>
  ) : (
    tooltip
  );
};
