import { Icon } from "@starlight/icons";
import { type CommandItem } from "@starlight/ui";
import type { Creation } from "#renderer/features/creation/use-creations.tsx";

export const creationItem = (creation: Creation, name: string): CommandItem => ({
  key: creation.key,
  label: creation.label,
  detail: creation.detail,
  leading: <Icon icon={creation.icon} />,
  run: () => creation.create(name),
});

export const creationAction = (creation: Creation): CommandItem => ({
  ...creationItem(creation, ""),
  label: `New ${creation.label}`,
});
