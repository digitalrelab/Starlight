import type { IconSvgElement } from "@hugeicons/react";
import { ArrowLeft01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Dialog } from "@base-ui/react";
import { dialogRow, dialogRows } from "./dialog.ts";
import { Icon } from "./icon.tsx";
import { Prompt, type PromptProps } from "./prompt.tsx";

export interface Choice {
  readonly label: string;
  readonly icon: IconSvgElement;
  readonly onChoose: () => void;
}

export interface ChoiceDialogProps extends Pick<PromptProps, "open" | "onOpenChange" | "title"> {
  readonly message: string;
  readonly choices: ReadonlyArray<Choice>;
}

export const ChoiceDialog = ({ open, onOpenChange, title, message, choices }: ChoiceDialogProps) => (
  <Prompt role="alertdialog" open={open} onOpenChange={onOpenChange} title={title}>
    <div aria-hidden className="px-dialog pt-4 text-lg font-medium">
      {title}
    </div>
    <Dialog.Description className="px-dialog pt-1 pb-4 text-subtle">{message}</Dialog.Description>
    <div className={dialogRows}>
      {choices.map(({ label, icon, onChoose }) => (
        <Dialog.Close key={label} className={dialogRow} onClick={onChoose}>
          <Icon icon={icon} className="text-subtle" />
          {label}
        </Dialog.Close>
      ))}
      <Dialog.Close className={dialogRow}>
        <Icon icon={ArrowLeft01Icon} className="text-subtle" />
        Cancel
      </Dialog.Close>
    </div>
  </Prompt>
);
