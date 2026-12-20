import { GearIcon } from "@starlight/icons";
import { MOD_KEY } from "@starlight/keyboard";
import { IconButton } from "@starlight/ui";
import { Link } from "@tanstack/react-router";
import { SETTINGS } from "#shared/menu-commands.ts";

const SHORTCUT = [MOD_KEY, SETTINGS.key];

export const SettingsButton = () => (
  <IconButton icon={GearIcon} label={SETTINGS.label} shortcut={SHORTCUT} render={<Link to="/settings" />} />
);
