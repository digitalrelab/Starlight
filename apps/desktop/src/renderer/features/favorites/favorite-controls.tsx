import type { Reference } from "@starlight/client";
import { Menu, Steady } from "@starlight/ui";
import { useFavorites } from "./favorites.ts";
import { favoriteAction, StarButton, type StarButtonProps } from "./star.tsx";

interface Props {
  readonly projectId: string;
  readonly target: Reference;
}

type ButtonProps = Props & Omit<StarButtonProps, "starred" | "onToggle">;

export const FavoriteButton = ({ projectId, target, ...star }: ButtonProps) => {
  const { isFavorite, toggle } = useFavorites(projectId);
  return <StarButton {...star} starred={isFavorite(target)} onToggle={() => toggle(target)} />;
};

export const FavoriteMenuItem = ({ projectId, target }: Props) => {
  const { isFavorite, toggle } = useFavorites(projectId);
  const { label, icon } = favoriteAction(isFavorite(target));
  return (
    <Steady>
      <Menu.Item icon={icon} onClick={() => toggle(target)}>
        {label}
      </Menu.Item>
    </Steady>
  );
};
