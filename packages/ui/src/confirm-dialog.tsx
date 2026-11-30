import type { IconSvgElement } from "@hugeicons/react";
import { Dialog } from "@base-ui/react";
import { cn } from "cn";
import { DialogCancel } from "./dialog-cancel.tsx";
import { dialogRow, dialogRows } from "./dialog.ts";
import { HoldButton } from "./hold-button.tsx";
import { Icon } from "./icon.tsx";
import { Prompt, type PromptProps } from "./prompt.tsx";

export interface ConfirmDialogProps extends Pick<PromptProps, "open" | "onOpenChange" | "finalFocus"> {
  readonly action: string;
  readonly subject: string;
  readonly shortenSubject?: boolean;
  readonly message: string;
  readonly icon: IconSvgElement;
  readonly onConfirm: () => void;
  readonly alternative?: { readonly action: string; readonly onConfirm: () => void } | undefined;
}

export const ConfirmDialog = ({
  open,
  onOpenChange,
  action,
  subject,
  shortenSubject = false,
  message,
  icon,
  onConfirm,
  alternative,
  finalFocus,
}: ConfirmDialogProps) => (
  <Prompt role="alertdialog" open={open} onOpenChange={onOpenChange} title={action} finalFocus={finalFocus}>
    <div className="flex px-dialog pt-4">
      <span
        className={cn(
          "truncate rounded-full bg-neutral px-2 text-sm leading-6 text-default",
          shortenSubject ? "max-w-56" : "max-w-full",
        )}
      >
        {subject}
      </span>
    </div>
    <Dialog.Description className="px-dialog py-4 text-lg">{message}</Dialog.Description>
    <div className={dialogRows}>
      <DialogCancel />
      {[{ action, onConfirm }, ...(alternative ? [alternative] : [])].map((choice) => (
        <HoldButton
          key={choice.action}
          className={cn(dialogRow, "text-danger")}
          onConfirm={() => {
            onOpenChange(false);
            choice.onConfirm();
          }}
        >
          <Icon icon={icon} />
          {`Hold to ${choice.action.charAt(0).toLowerCase()}${choice.action.slice(1)}`}
        </HoldButton>
      ))}
    </div>
  </Prompt>
);
