import { CheckmarkCircle02Icon, Delete02Icon } from "@hugeicons-pro/core-stroke-rounded";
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
}

export interface RowSelectionOptions {
  readonly selection: SelectionStore;
  readonly actions: RowActions;
  readonly open: boolean;
}

interface RowMenuProps extends Omit<RowSelectionOptions, "open"> {
  readonly id: string;
  readonly selected: boolean | undefined;
  readonly children: ReactNode;
}

const RowMenu = ({ selection, actions, id, selected, children }: RowMenuProps) => {
  const count = useSteady(useSelectedCount(selection));
  return (
    <>
      <Menu.Item
        icon={CheckmarkCircle02Icon}
        onClick={() => actions.select(id, { toggle: true, extend: false })}
      >
        {selected ? "Deselect" : "Select"}
      </Menu.Item>
      {selected && count > 1 ? (
        <>
          <Menu.Separator />
          <Menu.Item icon={Delete02Icon} onClick={actions.deleteSelected}>
            {`Delete ${formatNumber(count)} Selected`}
          </Menu.Item>
        </>
      ) : (
        children
      )}
    </>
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
      <RowMenu selection={selection} actions={actions} id={id} selected={selected}>
        {items}
      </RowMenu>
    ),
  };
};
