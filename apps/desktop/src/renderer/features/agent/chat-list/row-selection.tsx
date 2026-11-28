import { CheckmarkCircle02Icon, Delete02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Menu } from "@starlight/ui";
import { type MouseEvent, type ReactNode, useSyncExternalStore } from "react";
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

export interface RowSelectionOptions {
  readonly selection: SelectionStore;
  readonly id: string;
  readonly index: number;
  readonly openId: string | undefined;
  readonly onDelete: () => void;
}

interface RowMenuProps extends Pick<RowSelectionOptions, "selection" | "onDelete"> {
  readonly selected: boolean | undefined;
  readonly onToggle: () => void;
  readonly children: ReactNode;
}

const RowMenu = ({ selection, selected, onToggle, onDelete, children }: RowMenuProps) => {
  const count = useSelectedCount(selection);
  return (
    <>
      <Menu.Item icon={CheckmarkCircle02Icon} onClick={onToggle}>
        {selected ? "Deselect" : "Select"}
      </Menu.Item>
      {selected && count > 1 ? (
        <>
          <Menu.Separator />
          <Menu.Item icon={Delete02Icon} onClick={onDelete}>
            {`Delete ${formatNumber(count)} Selected`}
          </Menu.Item>
        </>
      ) : (
        children
      )}
    </>
  );
};

export const useRowSelection = ({
  selection,
  id,
  index,
  openId,
  onDelete,
}: RowSelectionOptions): RowSelection => {
  const selected = useSyncExternalStore(selection.subscribe, () =>
    selection.selectedCount() === 0 ? undefined : selection.has(id),
  );
  const select = (modifiers: Modifiers) => {
    if (selection.selectedCount() === 0 && openId !== undefined && openId !== id) selection.follow(openId);
    selection.select(index, modifiers);
  };
  return {
    selected,
    onClick: (event) => {
      if (isPlain(event)) return selection.clear();
      event.preventDefault();
      select(modifiersOf(event));
    },
    menuFor: (items) => (
      <RowMenu
        selection={selection}
        selected={selected}
        onToggle={() => select({ toggle: true, extend: false })}
        onDelete={onDelete}
      >
        {items}
      </RowMenu>
    ),
  };
};
