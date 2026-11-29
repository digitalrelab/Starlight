import { Tooltip as BaseTooltip } from "@base-ui/react";
import type { ReactElement } from "react";
import { cn } from "cn";
import { Kbd, type Shortcut } from "./kbd.tsx";
import { useFullscreenElement } from "./fullscreen.ts";
import { scaleMotion } from "./popup.ts";
import { SteadyContent } from "./steady.tsx";

export const TooltipProvider = BaseTooltip.Provider;

interface Props {
  readonly label: string;
  readonly shortcut?: Shortcut | undefined;
  readonly side?: "top" | "right" | "bottom" | "left";
  readonly open?: boolean;
  readonly children: ReactElement;
}

export const Tooltip = ({ label, shortcut, side = "top", open, children }: Props) => (
  <BaseTooltip.Root open={open}>
    <BaseTooltip.Trigger render={children} />
    <BaseTooltip.Portal container={useFullscreenElement()}>
      <BaseTooltip.Positioner side={side} sideOffset={6} className="z-tooltip">
        <BaseTooltip.Popup
          className={cn(
            scaleMotion,
            "flex origin-(--transform-origin) items-center gap-2 rounded-md bg-surface-overlay px-2 py-1 text-sm text-default shadow-overlay data-[instant]:transition-none",
          )}
          render={({ children, ...props }, state) => (
            <div {...props}>
              <SteadyContent open={open ?? state.open}>{children}</SteadyContent>
            </div>
          )}
        >
          {label}
          {shortcut ? <Kbd shortcut={shortcut} /> : null}
        </BaseTooltip.Popup>
      </BaseTooltip.Positioner>
    </BaseTooltip.Portal>
  </BaseTooltip.Root>
);
