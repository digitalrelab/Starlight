import { TrashIcon } from "@starlight/icons";
import { useStore } from "@starlight/store";
import { Menu, useSteady } from "@starlight/ui";
import type { MouseEvent, ReactNode } from "react";
import { useDraftEditTimes } from "#renderer/features/agent/chat-drafts.ts";
import { formatCount, formatNumber } from "#renderer/lib/format.ts";
import {
  isPlain,
  type Modifiers,
  modifiersOf,
  type SelectionStore,
  useSelectedIds,
} from "#renderer/lib/selection.ts";

export interface RowSelection {
  readonly selected: boolean | undefined;
  readonly onClick: (event: MouseEvent) => void;
  readonly menuFor: (items: ReactNode) => ReactNode;
}

export interface RowActions {
  readonly select: (id: string, modifiers: Modifiers) => void;
  readonly deleteSelected: () => void;
  readonly discardDrafts: (ids: ReadonlyArray<string>) => void;
}

export interface RowSelectionOptions {
  readonly selection: SelectionStore;
  readonly actions: () => RowActions;
  readonly open: boolean;
}

interface RowMenuProps extends Omit<RowSelectionOptions, "open"> {
  readonly selected: boolean | undefined;
  readonly children: ReactNode;
}

const RowMenu = ({ selection, actions, selected, children }: RowMenuProps) => {
  const selectedIds = useSelectedIds(selection);
  const count = useSteady(selectedIds.size);
  const draftedIds = useSteady([...useDraftEditTimes([...selectedIds]).keys()]);
  return selected && count > 1 ? (
    <>
      {draftedIds.length > 0 ? (
        <Menu.Item icon={TrashIcon} onClick={() => actions().discardDrafts(draftedIds)}>
          {`Discard ${formatCount(draftedIds.length, "Draft")}`}
        </Menu.Item>
      ) : null}
      <Menu.Item icon={TrashIcon} onClick={() => actions().deleteSelected()}>
        {`Delete ${formatNumber(count)} Selected`}
      </Menu.Item>
    </>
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
      actions().select(id, modifiersOf(event));
    },
    menuFor: (items) => (
      <RowMenu selection={selection} actions={actions} selected={selected}>
        {items}
      </RowMenu>
    ),
  };
};
