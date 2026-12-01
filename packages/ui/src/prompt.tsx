import { AlertDialog, Dialog } from "@base-ui/react";
import { createStore, useStore } from "@starlight/store";
import { type ReactNode, useLayoutEffect } from "react";
import { DialogFrame, type DialogFrameProps } from "./dialog-frame.tsx";

const openPrompts = createStore(0);

const count = (change: 1 | -1) => openPrompts.set(openPrompts.get() + change);

export const usePromptOpen = () => useStore(openPrompts, (open) => open > 0);

const ROOTS = { dialog: Dialog.Root, alertdialog: AlertDialog.Root };

export interface PromptProps extends Pick<DialogFrameProps, "initialFocus" | "finalFocus"> {
  readonly role: keyof typeof ROOTS;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title: string;
  readonly children: ReactNode;
}

export const Prompt = ({
  role,
  open,
  onOpenChange,
  title,
  initialFocus,
  finalFocus,
  children,
}: PromptProps) => {
  const Root = ROOTS[role];

  useLayoutEffect(() => {
    if (!open) return;
    count(1);
    return () => count(-1);
  }, [open]);

  return (
    <Root open={open} onOpenChange={onOpenChange}>
      <DialogFrame open={open} className="w-120" initialFocus={initialFocus} finalFocus={finalFocus}>
        <Dialog.Title className="sr-only">{title}</Dialog.Title>
        {children}
      </DialogFrame>
    </Root>
  );
};
