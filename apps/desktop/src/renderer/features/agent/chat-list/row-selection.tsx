import { Delete02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { useStore } from "@starlight/store";
import { Menu, useSteady } from "@starlight/ui";
import type { MouseEvent, ReactNode } from "react";
import { formatNumber } from "#renderer/lib/format.ts";
import {
  isPlain,
  type Modifiers,
  modifiersOf,
  type SelectionStore,
  useSelectedCount,
} from "#renderer/lib/selection.ts";

export interface RowSelection {
  readonly selected: boolean | undefined;
  readonly onClick: (event: MouseEvent) => void;
  readonly menuFor: (items: ReactNode) => ReactNode;
}

export interface RowActions {
  readonly select: (id: string, modifiers: Modifiers) => void;
  readonly deleteSelected: () => void;
  readonly moveUnread: (id: string) => void;
}

export interface RowSelectionOptions {
  readonly selection: SelectionStore;
  readonly actions: RowActions;
  readonly open: boolean;
}

interface RowMenuProps extends Omit<RowSelectionOptions, "open"> {
  readonly selected: boolean | undefined;
  readonly children: ReactNode;
}

const RowMenu = ({ selection, actions, selected, children }: RowMenuProps) => {
  const count = useSteady(useSelectedCount(selection));
  return selected && count > 1 ? (
    <Menu.Item icon={Delete02Icon} onClick={actions.deleteSelected}>
      {`Delete ${formatNumber(count)} Selected`}
    </Menu.Item>
  ) : (
    children
  );
};

export const useRowSelection = (
  id: string,
  { selection, actions, open }: RowSelectionOptions,
): RowSelection => {
  const selected = useStore(
    selection,
    ({ ids }) => ids.has(id) || (open && ids.size > 0 ? false : undefined),
  );
  return {
    selected,
    onClick: (event) => {
      if (isPlain(event)) return selection.clear();
      event.preventDefault();
      actions.select(id, modifiersOf(event));
    },
    menuFor: (items) => (
      <RowMenu selection={selection} actions={actions} selected={selected}>
        {items}
      </RowMenu>
    ),
  };
};
