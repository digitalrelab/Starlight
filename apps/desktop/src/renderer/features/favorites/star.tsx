import { StarIcon as StarFilledIcon } from "@hugeicons-pro/core-solid-rounded";
import { StarIcon } from "@hugeicons-pro/core-stroke-rounded";
import { cn, Icon, IconButton } from "@starlight/ui";

export const favoriteLabel = (starred: boolean) => (starred ? "Remove from favorites" : "Add to favorites");

export const Star = ({ starred }: { readonly starred: boolean }) => (
  <Icon icon={starred ? StarFilledIcon : StarIcon} className={starred ? "text-favorite" : undefined} />
);

interface Props {
  readonly name: string;
  readonly starred: boolean;
  readonly onToggle: () => void;
  readonly className?: string | undefined;
}

export const StarButton = ({ name, starred, onToggle, className }: Props) => (
  <IconButton
    icon={StarIcon}
    pressedIcon={StarFilledIcon}
    label={favoriteLabel(starred)}
    aria-label={starred ? `Remove ${name} from favorites` : `Add ${name} to favorites`}
    aria-pressed={starred}
    onClick={onToggle}
    size="sm"
    className={cn("shrink-0 aria-pressed:text-favorite", className)}
  />
);
