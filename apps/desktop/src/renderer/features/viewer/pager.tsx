import { ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { IconButton, type IconButtonProps } from "@starlight/ui";

export const PREVIOUS_SHORTCUT = ["ArrowLeft"];
export const NEXT_SHORTCUT = ["ArrowRight"];

export interface PagerProps {
  readonly onPrevious: (() => void) | undefined;
  readonly onNext: (() => void) | undefined;
  readonly size?: IconButtonProps["size"];
}

export const Pager = ({ onPrevious, onNext, size = "md" }: PagerProps) => (
  <>
    <IconButton
      label="Previous"
      icon={ArrowLeft01Icon}
      shortcut={PREVIOUS_SHORTCUT}
      size={size}
      disabled={!onPrevious}
      onClick={onPrevious}
    />
    <IconButton
      label="Next"
      icon={ArrowRight01Icon}
      shortcut={NEXT_SHORTCUT}
      size={size}
      disabled={!onNext}
      onClick={onNext}
    />
  </>
);
