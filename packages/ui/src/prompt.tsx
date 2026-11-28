import { AlertDialog, Dialog } from "@base-ui/react";
import { cn } from "cn";
import { type ComponentProps, type ReactNode, useLayoutEffect, useSyncExternalStore } from "react";
import { dialogBackdrop, dialogPopup, dialogViewport } from "./dialog.ts";
import { useFullscreenElement } from "./fullscreen.ts";

let openPrompts = 0;
const listeners = new Set<() => void>();

const count = (change: 1 | -1) => {
  openPrompts += change;
  for (const listener of listeners) listener();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const usePromptOpen = () => useSyncExternalStore(subscribe, () => openPrompts > 0);

const ROOTS = { dialog: Dialog.Root, alertdialog: AlertDialog.Root };

interface Props {
  readonly role: keyof typeof ROOTS;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title: string;
  readonly finalFocus?: ComponentProps<typeof Dialog.Popup>["finalFocus"];
  readonly children: ReactNode;
}

export const Prompt = ({ role, open, onOpenChange, title, finalFocus, children }: Props) => {
  const Root = ROOTS[role];

  useLayoutEffect(() => {
    if (!open) return;
    count(1);
    return () => count(-1);
  }, [open]);

  return (
    <Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal container={useFullscreenElement()}>
        <Dialog.Backdrop className={dialogBackdrop} />
        <Dialog.Viewport className={dialogViewport}>
          <Dialog.Popup className={cn(dialogPopup, "w-120")} finalFocus={finalFocus}>
            <Dialog.Title className="sr-only">{title}</Dialog.Title>
            {children}
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Root>
  );
};
