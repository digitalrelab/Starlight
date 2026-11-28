import { ArrowLeft01Icon, PencilEdit02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Dialog } from "@base-ui/react";
import { cn } from "cn";
import { useState } from "react";
import { useFullscreenElement } from "./fullscreen.ts";
import { dialogBackdrop, dialogPopup, dialogRow, dialogRows, dialogViewport } from "./dialog.ts";
import { Icon } from "./icon.tsx";

export interface RenameDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly noun: string;
  readonly value: string;
  readonly onRename: (name: string) => void;
}

const Form = ({ onOpenChange, noun, value, onRename }: Omit<RenameDialogProps, "open">) => {
  const [draft, setDraft] = useState(value);
  const name = draft.trim();
  const changed = name !== "" && name !== value;

  return (
    <form
      className="flex flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        if (!changed) return;
        onOpenChange(false);
        onRename(name);
      }}
    >
      <input
        aria-label="Name"
        value={draft}
        onChange={(event) => setDraft(event.currentTarget.value)}
        onFocus={(event) => event.currentTarget.select()}
        className="h-14 bg-transparent px-dialog text-lg outline-none"
      />
      <div className={dialogRows}>
        <button type="submit" disabled={!changed} className={cn(dialogRow, "disabled:text-subtlest")}>
          <Icon icon={PencilEdit02Icon} />
          <span className="min-w-0 truncate">
            {changed ? `Rename ${noun} to “${name}”` : `Rename ${noun}`}
          </span>
        </button>
        <Dialog.Close className={dialogRow}>
          <Icon icon={ArrowLeft01Icon} className="text-subtle" />
          Cancel
        </Dialog.Close>
      </div>
    </form>
  );
};

export const RenameDialog = ({ open, onOpenChange, ...props }: RenameDialogProps) => (
  <Dialog.Root open={open} onOpenChange={onOpenChange}>
    <Dialog.Portal container={useFullscreenElement()}>
      <Dialog.Backdrop className={dialogBackdrop} />
      <Dialog.Viewport className={dialogViewport}>
        <Dialog.Popup className={cn(dialogPopup, "w-120")}>
          <Dialog.Title className="sr-only">{`Rename ${props.noun}`}</Dialog.Title>
          <Form onOpenChange={onOpenChange} {...props} />
        </Dialog.Popup>
      </Dialog.Viewport>
    </Dialog.Portal>
  </Dialog.Root>
);
