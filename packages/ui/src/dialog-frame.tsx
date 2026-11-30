import { Dialog } from "@base-ui/react";
import { cn } from "cn";
import type { ComponentProps } from "react";
import { useFullscreenElement } from "./fullscreen.ts";
import { scaleMotion } from "./popup.ts";
import { SteadyContent } from "./steady.tsx";

const timing = "duration-200 data-[ending-style]:duration-150 data-[ending-style]:ease-in";

const backdrop = cn(
  "fixed inset-0 z-overlay bg-blanket transition-opacity data-[ending-style]:opacity-0 data-[starting-style]:opacity-0",
  timing,
);

const viewport =
  "fixed inset-0 z-overlay flex flex-col items-center p-4 before:max-h-[clamp(0rem,12vh_-_1rem,7rem)] before:grow after:grow";

const popup = cn(
  "flex max-w-full flex-col overflow-hidden rounded-xl bg-surface-overlay shadow-overlay outline-none",
  scaleMotion,
  timing,
);

export interface DialogFrameProps extends Omit<ComponentProps<typeof Dialog.Popup>, "className"> {
  readonly open: boolean;
  readonly className: string;
}

export const DialogFrame = ({ open, className, children, ...props }: DialogFrameProps) => (
  <Dialog.Portal container={useFullscreenElement()}>
    <Dialog.Backdrop forceRender className={backdrop} />
    <Dialog.Viewport className={viewport}>
      <Dialog.Popup className={cn(popup, className)} {...props}>
        <SteadyContent open={open}>{children}</SteadyContent>
      </Dialog.Popup>
    </Dialog.Viewport>
  </Dialog.Portal>
);
