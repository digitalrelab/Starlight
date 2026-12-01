import { type CommandItem, Icon } from "@starlight/ui";
import type { Creation } from "#renderer/features/creation/use-creations.tsx";

export const creationItem = (creation: Creation, label: string, name: string): CommandItem => ({
  key: creation.key,
  label,
  detail: creation.detail,
  leading: <Icon icon={creation.icon} />,
  run: () => creation.create(name),
});
