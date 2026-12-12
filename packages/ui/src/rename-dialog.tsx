import { Icon, PencilSquareIcon } from "@starlight/icons";
import { cn } from "cn";
import { useState } from "react";
import { DialogCancel } from "./dialog-cancel.tsx";
import { dialogRow, dialogRows } from "./dialog.ts";
import { Prompt, type PromptProps } from "./prompt.tsx";

export interface RenameDialogProps extends Pick<PromptProps, "open" | "onOpenChange"> {
  readonly noun: string;
  readonly value: string;
  readonly onRename: (name: string) => void;
  readonly select?: ((input: HTMLInputElement) => void) | undefined;
}

const selectAll = (input: HTMLInputElement) => input.select();

const Form = ({
  onOpenChange,
  noun,
  value,
  onRename,
  select = selectAll,
}: Omit<RenameDialogProps, "open">) => {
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
        onFocus={(event) => select(event.currentTarget)}
        className="h-14 bg-transparent px-dialog text-lg outline-none"
      />
      <div className={dialogRows}>
        <button type="submit" disabled={!changed} className={cn(dialogRow, "disabled:text-subtlest")}>
          <Icon icon={PencilSquareIcon} />
          <span className="min-w-0 truncate">
            {changed ? `Rename ${noun} to “${name}”` : `Rename ${noun}`}
          </span>
        </button>
        <DialogCancel />
      </div>
    </form>
  );
};

export const RenameDialog = ({ open, onOpenChange, ...props }: RenameDialogProps) => (
  <Prompt role="dialog" open={open} onOpenChange={onOpenChange} title={`Rename ${props.noun}`}>
    <Form onOpenChange={onOpenChange} {...props} />
  </Prompt>
);
