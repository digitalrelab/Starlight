import type { Reference } from "@starlight/client";
import { Menu } from "@starlight/ui";
import { useFavorites } from "./favorites.ts";
import { favoriteLabel, Star, StarButton } from "./star.tsx";

interface Props {
  readonly projectId: string;
  readonly target: Reference;
}

interface ButtonProps extends Props {
  readonly name: string;
  readonly className?: string;
}

export const FavoriteButton = ({ projectId, target, name, className }: ButtonProps) => {
  const { isFavorite, toggle } = useFavorites(projectId);
  return (
    <StarButton
      name={name}
      starred={isFavorite(target)}
      onToggle={() => toggle(target)}
      className={className}
    />
  );
};

export const FavoriteMenuItem = ({ projectId, target }: Props) => {
  const { isFavorite, toggle } = useFavorites(projectId);
  const starred = isFavorite(target);
  return (
    <Menu.Item icon={<Star starred={starred} />} onClick={() => toggle(target)}>
      {favoriteLabel(starred)}
    </Menu.Item>
  );
};
