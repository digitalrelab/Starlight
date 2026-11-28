import { CheckmarkCircle02Icon, Delete02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Button, Menu } from "@starlight/ui";
import type { KeyboardEvent, MouseEvent, ReactNode } from "react";
import { SidebarActionsSlot } from "#renderer/features/shell/sidebar.tsx";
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
  readonly openIndex: number;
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
  openIndex,
  onDelete,
}: RowSelectionOptions): RowSelection => {
  const selected = useIsSelected(selection, id);
  return {
    selected,
    onClick: (event) => {
      if (isPlain(event)) return selection.clear();
      event.preventDefault();
      const modifiers = modifiersOf(event);
      if (modifiers.extend && selection.selectedCount() === 0) {
        selection.select(openIndex, { toggle: false, extend: false });
      }
      selection.select(index, modifiers);
    },
    menuFor: (items) => (
      <RowMenu selection={selection} index={index} selected={selected} onDelete={onDelete}>
        {items}
      </RowMenu>
    ),
  };
};

interface ActionsProps {
  readonly selection: SelectionStore;
  readonly onKeyDown: (event: KeyboardEvent) => void;
  readonly onDelete: () => void;
}

export const SelectionActions = ({ selection, onKeyDown, onDelete }: ActionsProps) => {
  const count = useSelectedCount(selection);
  return count === 0 ? null : (
    <SidebarActionsSlot.Fill>
      <div role="group" aria-label="Selected chats" className="flex items-center gap-1" onKeyDown={onKeyDown}>
        <span className="min-w-0 flex-1 truncate px-2 text-sm text-subtle tabular-nums" aria-live="polite">
          {`${formatNumber(count)} selected`}
        </span>
        <Button className="text-danger" onClick={onDelete}>
          Delete
        </Button>
        <Button onClick={selection.clear}>Cancel</Button>
      </div>
    </SidebarActionsSlot.Fill>
  );
};
