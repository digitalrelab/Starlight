import { Dialog } from "@base-ui/react";
import { cn } from "cn";
import { type ReactNode, useRef } from "react";
import { DialogClose } from "./dialog-close.tsx";
import { DialogFrame } from "./dialog-frame.tsx";
import { overlaySurfaces } from "./popup.ts";
import { ScrollArea } from "./scroll-area.tsx";

export interface ContentDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title: string;
  readonly actions?: ReactNode;
  readonly children: ReactNode;
}

export const ContentDialog = ({ open, onOpenChange, title, actions, children }: ContentDialogProps) => {
  const popupRef = useRef<HTMLDivElement>(null);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <DialogFrame
        ref={popupRef}
        open={open}
        initialFocus={popupRef}
        className={cn("w-140", overlaySurfaces)}
      >
        <header className="flex shrink-0 items-center gap-1 pt-3 pr-3 pb-1 pl-dialog">
          <Dialog.Title className="mr-auto text-lg font-medium">{title}</Dialog.Title>
          {actions}
          <DialogClose />
        </header>
        <ScrollArea contentClassName="px-dialog pt-2 pb-dialog">{children}</ScrollArea>
      </DialogFrame>
    </Dialog.Root>
  );
};
