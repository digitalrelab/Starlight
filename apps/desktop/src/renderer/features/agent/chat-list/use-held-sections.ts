import { type PointerEvent as ReactPointerEvent, useEffect, useEffectEvent, useRef, useState } from "react";
import type { SelectionStore } from "#renderer/lib/selection.ts";
import type { ChatListItem } from "./chat-items.ts";

export type SectionOf = (item: ChatListItem) => string;

interface Place {
  readonly at: number;
  readonly section: string;
}

export const useHeldSections = (
  items: ReadonlyArray<ChatListItem>,
  sectionOf: SectionOf,
  selection: SelectionStore,
) => {
  const placeOf = (item: ChatListItem): Place => ({ at: item.at, section: sectionOf(item) });
  const [held, setHeld] = useState<ReadonlyMap<string, Place> | null>(null);
  const hovered = useRef(false);
  const lastInside = useRef<Event>(null);

  const update = useEffectEvent(() => {
    const holding = hovered.current || selection.selectedCount() > 0;
    setHeld((current) =>
      holding ? (current ?? new Map(items.map((item) => [item.id, placeOf(item)]))) : null,
    );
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

  const placed = items
    .map((item) => ({ item, ...(held?.get(item.id) ?? placeOf(item)) }))
    .toSorted((a, b) => b.at - a.at);

  return {
    sections: [...Map.groupBy(placed, ({ section }) => section)].map(
      ([title, rows]) => [title, rows.map(({ item }) => item)] as const,
    ),
    onPointerOver: ({ nativeEvent }: ReactPointerEvent) => {
      lastInside.current = nativeEvent;
    },
  };
};
