import type { IconSvgElement } from "@hugeicons/react";
import { ArrowLeft01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { AlertDialog } from "@base-ui/react";
import { cn } from "cn";
import type { ComponentProps } from "react";
import { dialogRow, dialogRows } from "./dialog.ts";
import { HoldButton } from "./hold-button.tsx";
import { Icon } from "./icon.tsx";
import { Prompt } from "./prompt.tsx";

export interface ConfirmDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly action: string;
  readonly subject: string;
  readonly message: string;
  readonly icon: IconSvgElement;
  readonly onConfirm: () => void;
  readonly finalFocus?: ComponentProps<typeof AlertDialog.Popup>["finalFocus"];
}

export const ConfirmDialog = ({
  open,
  onOpenChange,
  action,
  subject,
  message,
  icon,
  onConfirm,
  finalFocus,
}: ConfirmDialogProps) => (
  <Prompt role="alertdialog" open={open} onOpenChange={onOpenChange} title={action} finalFocus={finalFocus}>
    <div className="flex px-dialog pt-4">
      <span className="inline-flex h-6 max-w-full items-center truncate rounded-full bg-neutral px-2 text-sm text-default">
        {subject}
      </span>
    </div>
    <AlertDialog.Description className="flex min-h-14 items-center px-dialog text-lg">
      {message}
    </AlertDialog.Description>
    <div className={dialogRows}>
      <AlertDialog.Close autoFocus className={dialogRow}>
        <Icon icon={ArrowLeft01Icon} className="text-subtle" />
        Cancel
      </AlertDialog.Close>
      <HoldButton
        className={cn(dialogRow, "text-danger")}
        onConfirm={() => {
          onOpenChange(false);
          onConfirm();
        }}
      >
        <Icon icon={icon} />
        {`Hold to ${action.charAt(0).toLowerCase()}${action.slice(1)}`}
      </HoldButton>
    </div>
  </Prompt>
);
