import { Delete02Icon, PencilEdit01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { IconButton } from "@starlight/ui";
import type { ReactNode } from "react";

interface Props {
  readonly disabled: boolean;
  readonly deleteLabel: string;
  readonly onEdit: (() => void) | undefined;
  readonly onDelete: () => void;
  readonly children?: ReactNode;
}

export const MessageActions = ({ disabled, deleteLabel, onEdit, onDelete, children }: Props) => (
  <div className="flex opacity-0 transition-opacity group-focus-within/message:opacity-100 group-hover/message:opacity-100">
    {children}
    {onEdit ? (
      <IconButton size="sm" icon={PencilEdit01Icon} label="Edit" disabled={disabled} onClick={onEdit} />
    ) : null}
    <IconButton size="sm" icon={Delete02Icon} label={deleteLabel} disabled={disabled} onClick={onDelete} />
  </div>
);
