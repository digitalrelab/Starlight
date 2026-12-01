import { Dialog } from "@base-ui/react";
import { cn } from "cn";
import { type ComponentProps, type KeyboardEvent, useRef } from "react";
import { useFullscreenElement } from "./fullscreen.ts";
import { overlaySurface } from "./popup.ts";
import { isPressKey } from "./press-key.ts";
import { ShortcutSurface } from "./shortcuts.tsx";
import { SteadyContent } from "./steady.tsx";

const timing = "duration-200 data-[ending-style]:duration-150 data-[ending-style]:ease-in";

const backdrop = cn(
  "fixed inset-0 z-overlay bg-blanket transition-opacity data-[ending-style]:opacity-0 data-[starting-style]:opacity-0",
  timing,
);

const viewport =
  "fixed inset-0 z-overlay flex flex-col items-center p-4 before:max-h-[clamp(0rem,12vh_-_1rem,7rem)] before:grow after:grow";

const popup = cn("flex max-w-full flex-col overflow-hidden rounded-xl", overlaySurface, timing);

const ignorePress = (event: KeyboardEvent) => {
  if (!isPressKey(event.key)) return;
  event.preventDefault();
  event.stopPropagation();
};

export interface DialogFrameProps extends Omit<ComponentProps<typeof Dialog.Popup>, "className"> {
  readonly open: boolean;
  readonly className: string;
}

export const DialogFrame = ({ open, className, children, ...props }: DialogFrameProps) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  return (
    <Dialog.Portal container={useFullscreenElement()}>
      <Dialog.Backdrop forceRender className={backdrop} />
      <Dialog.Viewport ref={viewportRef} className={viewport}>
        <ShortcutSurface surface={viewportRef} open={open}>
          <Dialog.Popup
            className={cn(popup, className)}
            onKeyDownCapture={open ? undefined : ignorePress}
            onKeyUpCapture={open ? undefined : ignorePress}
            {...props}
          >
            <SteadyContent open={open}>{children}</SteadyContent>
          </Dialog.Popup>
        </ShortcutSurface>
      </Dialog.Viewport>
    </Dialog.Portal>
  );
};
