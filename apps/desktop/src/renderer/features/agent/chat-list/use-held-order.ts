import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { SelectionStore } from "#renderer/lib/selection.ts";
import { byRecent, type ChatListItem } from "./chat-items.ts";

export const useHeldOrder = (items: ReadonlyArray<ChatListItem>, selection: SelectionStore) => {
  const [held, setHeld] = useState<ReadonlyMap<string, number> | null>(null);
  const hovered = useRef(false);

  const hold = () => setHeld((current) => current ?? new Map(items.map(({ id, at }) => [id, at])));
  const onSelection = useEffectEvent(() => {
    if (selection.selectedCount() > 0) hold();
    else if (!hovered.current) setHeld(null);
  });
  useEffect(() => selection.subscribe(() => onSelection()), [selection]);

  return {
    ordered: held
      ? items.map((item) => ({ ...item, at: held.get(item.id) ?? item.at })).toSorted(byRecent)
      : items,
    handlers: {
      onPointerEnter: () => {
        hovered.current = true;
        hold();
      },
      onPointerLeave: () => {
        hovered.current = false;
        if (selection.selectedCount() === 0) setHeld(null);
      },
    },
  };
};
