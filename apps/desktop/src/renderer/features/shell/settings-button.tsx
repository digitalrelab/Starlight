import { Settings01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { IconButton } from "@starlight/ui";
import { Link } from "@tanstack/react-router";
import { SETTINGS_KEY } from "#shared/menu-keys.ts";

const SHORTCUT = ["Meta", SETTINGS_KEY];

export const SettingsButton = () => (
  <IconButton icon={Settings01Icon} label="Settings" shortcut={SHORTCUT} render={<Link to="/settings" />} />
);
