import type { ReadableStore } from "@starlight/store";
import { anyString, defineStored } from "./storage.ts";

const SEPARATOR = ",";
const LIMIT = 100;

export const defineRecents = (name: string) => {
  const stored = defineStored(name, anyString, "");
  const ids = () => stored.get().split(SEPARATOR).filter(Boolean);

  const order: ReadableStore<string> = stored;

  return {
    order,
    touch: (id: string) => {
      const current = ids();
      if (current[0] === id) return;
      const next = [id, ...current.filter((other) => other !== id)];
      stored.set(next.slice(0, LIMIT).join(SEPARATOR));
    },
    sort: <Item>(items: ReadonlyArray<Item>, idOf: (item: Item) => string) => {
      const ranks = new Map(ids().map((id, index) => [id, index]));
      const rank = (item: Item) => ranks.get(idOf(item)) ?? ranks.size;
      return items.toSorted((a, b) => rank(a) - rank(b));
    },
  };
};
