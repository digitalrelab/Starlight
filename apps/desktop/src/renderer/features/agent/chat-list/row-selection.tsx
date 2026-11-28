import { CheckmarkCircle02Icon, Delete02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Menu } from "@starlight/ui";
import type { MouseEvent, ReactNode } from "react";
import { formatNumber } from "#renderer/lib/format.ts";
import {
  isPlain,
  modifiersOf,
  type SelectionStore,
  useIsSelected,
  useSelectedCount,
} from "#renderer/lib/selection.ts";

export interface RowSelection {
  readonly selected: boolean;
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

interface RowMenuProps extends Pick<RowSelectionOptions, "selection" | "index" | "onDelete"> {
  readonly selected: boolean;
  readonly children: ReactNode;
}

const RowMenu = ({ selection, index, selected, onDelete, children }: RowMenuProps) => {
  const count = useSelectedCount(selection);
  return (
    <>
      <Menu.Item
        icon={CheckmarkCircle02Icon}
        onClick={() => selection.select(index, { toggle: true, extend: false })}
      >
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
  const selected = useIsSelected(selection, id);
  return {
    selected,
    onClick: (event) => {
      if (isPlain(event)) return selection.clear();
      event.preventDefault();
      selection.select(index, modifiersOf(event), selection.selectedCount() === 0 ? openId : undefined);
    },
    menuFor: (items) => (
      <RowMenu selection={selection} index={index} selected={selected} onDelete={onDelete}>
        {items}
      </RowMenu>
    ),
  };
};
