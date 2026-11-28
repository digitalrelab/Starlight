import { ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { IconButton, type IconButtonProps } from "@starlight/ui";

export const PREVIOUS_KEY = "ArrowLeft";
export const NEXT_KEY = "ArrowRight";

interface Props {
  readonly onPrevious: (() => void) | undefined;
  readonly onNext: (() => void) | undefined;
  readonly size?: IconButtonProps["size"];
}

export const Pager = ({ onPrevious, onNext, size = "md" }: Props) => (
  <>
    <IconButton
      label="Previous"
      icon={ArrowLeft01Icon}
      shortcut={[PREVIOUS_KEY]}
      size={size}
      disabled={!onPrevious}
      onClick={onPrevious}
    />
    <IconButton
      label="Next"
      icon={ArrowRight01Icon}
      shortcut={[NEXT_KEY]}
      size={size}
      disabled={!onNext}
      onClick={onNext}
    />
  </>
);
