import { type PointerEvent as ReactPointerEvent, useEffect, useEffectEvent, useRef, useState } from "react";
import { waitingFirst } from "#renderer/features/agent/chat-status.ts";
import type { SelectionStore } from "#renderer/lib/selection.ts";
import type { ChatListItem } from "./chat-items.ts";

type SortKey = Pick<ChatListItem, "status" | "unread" | "at">;

const isMarkedUnread = (item: ChatListItem, held: SortKey) =>
  item.unread && !held.unread && item.status === held.status && item.at === held.at;

const holdItem = (item: ChatListItem, held: SortKey | undefined): ChatListItem =>
  held && !isMarkedUnread(item, held) ? { ...item, ...held } : item;

export const useHeldOrder = (items: ReadonlyArray<ChatListItem>, selection: SelectionStore) => {
  const [held, setHeld] = useState<ReadonlyMap<string, SortKey> | null>(null);
  const hovered = useRef(false);
  const lastInside = useRef<Event>(null);

  const update = useEffectEvent(() => {
    const holding = hovered.current || selection.selectedCount() > 0;
    setHeld((current) =>
      holding
        ? (current ?? new Map(items.map(({ id, status, unread, at }) => [id, { status, unread, at }])))
        : null,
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

  return {
    items: items
      .map((item) => holdItem(item, held?.get(item.id)))
      .toSorted((a, b) => waitingFirst(a.status, b.status) || b.at - a.at),
    release: () => setHeld(null),
    onPointerOver: ({ nativeEvent }: ReactPointerEvent) => {
      lastInside.current = nativeEvent;
    },
  };
};
