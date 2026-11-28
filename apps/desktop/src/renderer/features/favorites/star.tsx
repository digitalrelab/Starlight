import { StarIcon as StarFilledIcon } from "@hugeicons-pro/core-solid-rounded";
import { StarIcon, StarOffIcon } from "@hugeicons-pro/core-stroke-rounded";
import { cn, Icon, IconButton, type IconButtonProps } from "@starlight/ui";

const STAR_SIZE = 14;

export const favoriteAction = (starred: boolean) =>
  starred
    ? { label: "Remove from favorites", icon: StarOffIcon }
    : { label: "Add to favorites", icon: StarIcon };

export interface StarButtonProps extends Pick<IconButtonProps, "size"> {
  readonly name: string;
  readonly starred: boolean;
  readonly onToggle: () => void;
  readonly className?: string | undefined;
}

export const StarButton = ({ name, starred, onToggle, size = "sm", className }: StarButtonProps) => (
  <IconButton
    icon={<Icon icon={StarIcon} size={STAR_SIZE} />}
    pressedIcon={<Icon icon={StarFilledIcon} size={STAR_SIZE} />}
    label={favoriteAction(starred).label}
    aria-label={starred ? `Remove ${name} from favorites` : `Add ${name} to favorites`}
    aria-pressed={starred}
    onClick={onToggle}
    size={size}
    className={cn("shrink-0 aria-pressed:text-favorite", className)}
  />
);
