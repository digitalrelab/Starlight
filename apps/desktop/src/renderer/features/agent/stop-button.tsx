import { Icon, StopSolidIcon } from "@starlight/icons";
import { IconButton, type Shortcut } from "@starlight/ui";

export const STOP_GLYPH = <Icon icon={StopSolidIcon} size={12} />;

interface Props {
  readonly shortcut?: Shortcut;
  readonly onClick: () => void;
}

export const StopButton = ({ shortcut, onClick }: Props) => (
  <IconButton
    type="button"
    icon={STOP_GLYPH}
    label="Stop"
    shortcut={shortcut}
    className="bg-danger text-danger highlighted:bg-danger-hovered not-aria-pressed:highlighted:text-danger"
    onClick={onClick}
  />
);
