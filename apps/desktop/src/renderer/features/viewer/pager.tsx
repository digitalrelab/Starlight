import { ChevronLeftIcon, ChevronRightIcon } from "@starlight/icons";
import { IconButton, type IconButtonProps, useShortcuts } from "@starlight/ui";

const PREVIOUS_SHORTCUT = ["ArrowLeft"];
const NEXT_SHORTCUT = ["ArrowRight"];

export interface PagerActions {
  readonly onPrevious: (() => void) | undefined;
  readonly onNext: (() => void) | undefined;
}

interface PagerProps extends PagerActions {
  readonly size?: IconButtonProps["size"];
}

export const PagerShortcuts = ({ onPrevious, onNext }: PagerActions) => {
  useShortcuts([
    { shortcut: PREVIOUS_SHORTCUT, run: onPrevious },
    { shortcut: NEXT_SHORTCUT, run: onNext },
  ]);
  return null;
};

export const Pager = ({ onPrevious, onNext, size = "md" }: PagerProps) => (
  <>
    <IconButton
      label="Previous"
      icon={ChevronLeftIcon}
      shortcut={PREVIOUS_SHORTCUT}
      size={size}
      disabled={!onPrevious}
      onClick={onPrevious}
    />
    <IconButton
      label="Next"
      icon={ChevronRightIcon}
      shortcut={NEXT_SHORTCUT}
      size={size}
      disabled={!onNext}
      onClick={onNext}
    />
  </>
);
