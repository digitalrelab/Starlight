import { type PointerEvent as ReactPointerEvent, useEffect, useEffectEvent, useRef, useState } from "react";
import type { SelectionStore } from "#renderer/lib/selection.ts";
import { byRecent, type ChatListItem } from "./chat-items.ts";

export const useHeldOrder = (items: ReadonlyArray<ChatListItem>, selection: SelectionStore) => {
  const [held, setHeld] = useState<ReadonlyMap<string, number> | null>(null);
  const hovered = useRef(false);
  const lastInside = useRef<Event>(null);

  const update = useEffectEvent(() => {
    const holding = hovered.current || selection.selectedCount() > 0;
    setHeld((current) => (holding ? (current ?? new Map(items.map(({ id, at }) => [id, at]))) : null));
  });

  useEffect(() => selection.subscribe(() => update()), [selection]);

  useEffect(() => {
    const hover = (next: boolean) => {
      if (next === hovered.current) return;
      hovered.current = next;
      update();
    };
    const onOver = (event: Event) => hover(event === lastInside.current);
    const onLeave = () => hover(false);
    window.addEventListener("pointerover", onOver);
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointerover", onOver);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return {
    ordered: held
      ? items.map((item) => ({ ...item, at: held.get(item.id) ?? item.at })).toSorted(byRecent)
      : items,
    onPointerOver: ({ nativeEvent }: ReactPointerEvent) => {
      lastInside.current = nativeEvent;
    },
  };
};
