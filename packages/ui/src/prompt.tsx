import { AlertDialog, Dialog } from "@base-ui/react";
import { type ReactNode, useLayoutEffect, useSyncExternalStore } from "react";
import { DialogFrame, type DialogFrameProps } from "./dialog-frame.tsx";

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

export interface PromptProps extends Pick<DialogFrameProps, "finalFocus"> {
  readonly role: keyof typeof ROOTS;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title: string;
  readonly children: ReactNode;
}

export const Prompt = ({ role, open, onOpenChange, title, finalFocus, children }: PromptProps) => {
  const Root = ROOTS[role];

  useLayoutEffect(() => {
    if (!open) return;
    count(1);
    return () => count(-1);
  }, [open]);

  return (
    <Root open={open} onOpenChange={onOpenChange}>
      <DialogFrame className="w-120" finalFocus={finalFocus}>
        <Dialog.Title className="sr-only">{title}</Dialog.Title>
        {children}
      </DialogFrame>
    </Root>
  );
};
