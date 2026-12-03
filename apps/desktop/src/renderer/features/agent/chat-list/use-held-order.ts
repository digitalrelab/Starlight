import { type PointerEvent as ReactPointerEvent, useEffect, useEffectEvent, useRef, useState } from "react";
import { waitingFirst } from "#renderer/features/agent/chat-status.ts";
import type { SelectionStore } from "#renderer/lib/selection.ts";
import type { ChatListItem } from "./chat-items.ts";

type SortKey = Pick<ChatListItem, "status" | "unread" | "at" | "drafted">;

const sortKeysOf = (items: ReadonlyArray<ChatListItem>) =>
  items.map(({ id, status, unread, at, drafted }): [string, SortKey] => [
    id,
    { status, unread, at, drafted },
  ]);

export const useHeldOrder = (items: ReadonlyArray<ChatListItem>, selection: SelectionStore) => {
  const [held, setHeld] = useState<ReadonlyMap<string, SortKey> | null>(null);
  const hovered = useRef(false);
  const lastInside = useRef<Event>(null);

  const update = useEffectEvent(() => {
    const holding = hovered.current || selection.selectedCount() > 0;
    setHeld((current) => (holding ? (current ?? new Map(sortKeysOf(items))) : null));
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
    items: items
      .map((item): ChatListItem => ({ ...item, ...held?.get(item.id) }))
      .toSorted((a, b) => waitingFirst(a.status, b.status) || b.at - a.at),
    holdAsRead: (ids: ReadonlyArray<string>) => {
      const read = items.filter(({ id }) => ids.includes(id)).map((item) => ({ ...item, unread: false }));
      setHeld((current) => current && new Map([...current, ...sortKeysOf(read)]));
    },
    onPointerOver: ({ nativeEvent }: ReactPointerEvent) => {
      lastInside.current = nativeEvent;
    },
  };
};
