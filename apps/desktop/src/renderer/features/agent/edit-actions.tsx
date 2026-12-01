import { PencilIcon, TrashIcon } from "@starlight/icons";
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
      <IconButton size="sm" icon={PencilIcon} label="Edit" disabled={disabled} onClick={onEdit} />
    ) : null}
    <IconButton size="sm" icon={TrashIcon} label={deleteLabel} disabled={disabled} onClick={onDelete} />
  </>
);
