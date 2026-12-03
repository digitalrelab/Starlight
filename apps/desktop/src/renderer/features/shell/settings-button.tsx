import { GearIcon } from "@starlight/icons";
import { IconButton } from "@starlight/ui";
import { Link } from "@tanstack/react-router";
import { SETTINGS } from "#shared/menu-commands.ts";

const SHORTCUT = ["Meta", SETTINGS.key];

export const SettingsButton = () => (
  <IconButton icon={GearIcon} label={SETTINGS.label} shortcut={SHORTCUT} render={<Link to="/settings" />} />
);
