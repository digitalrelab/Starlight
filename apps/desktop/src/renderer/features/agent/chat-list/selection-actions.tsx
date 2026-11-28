import { Button } from "@starlight/ui";
import type { KeyboardEvent } from "react";
import { SidebarActionsSlot } from "#renderer/features/shell/sidebar.tsx";
import { formatNumber } from "#renderer/lib/format.ts";
import { type SelectionStore, useSelectedCount } from "#renderer/lib/selection.ts";

interface Props {
  readonly selection: SelectionStore;
  readonly onKeyDown: (event: KeyboardEvent) => void;
  readonly onDelete: () => void;
}

export const SelectionActions = ({ selection, onKeyDown, onDelete }: Props) => {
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
