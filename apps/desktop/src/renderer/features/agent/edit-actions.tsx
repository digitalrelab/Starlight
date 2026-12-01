import { Delete02Icon, PencilEdit01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { IconButton } from "@starlight/ui";

interface Props {
  readonly disabled: boolean;
  readonly deleteLabel: string;
  readonly onEdit: (() => void) | undefined;
  readonly onDelete: () => void;
}

export const EditActions = ({ disabled, deleteLabel, onEdit, onDelete }: Props) => (
  <>
    {onEdit ? (
      <IconButton size="sm" icon={PencilEdit01Icon} label="Edit" disabled={disabled} onClick={onEdit} />
    ) : null}
    <IconButton size="sm" icon={Delete02Icon} label={deleteLabel} disabled={disabled} onClick={onDelete} />
  </>
);
