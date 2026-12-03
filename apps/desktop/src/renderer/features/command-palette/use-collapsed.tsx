import { ChevronDownIcon, Icon } from "@starlight/icons";
import type { CommandItem } from "@starlight/ui";
import { useState } from "react";

export const useCollapsed = (key: string, items: ReadonlyArray<CommandItem>, rows: number) => {
  const [showsAll, setShowsAll] = useState(false);
  if (showsAll || items.length <= rows + 1) return items;
  const showMore: CommandItem = {
    key: `${key}-show-more`,
    label: `Show ${items.length - rows} more`,
    leading: <Icon icon={ChevronDownIcon} />,
    staysOpen: true,
    run: () => setShowsAll(true),
  };
  return [...items.slice(0, rows), showMore];
};
