import type { ReadableStore } from "@starlight/store";
import { anyString, defineStored } from "./storage.ts";

const SEPARATOR = ",";

export const defineRecents = (name: string) => {
  const stored = defineStored(name, anyString, "");
  const ids = () => stored.get().split(SEPARATOR).filter(Boolean);
  const save = (next: ReadonlyArray<string>) => stored.set(next.join(SEPARATOR));

  const latest: ReadableStore<string | undefined> = {
    get: () => ids()[0],
    subscribe: stored.subscribe,
  };

  return {
    ids,
    latest,
    touch: (id: string) => {
      const current = ids();
      if (current[0] !== id) save([id, ...current.filter((other) => other !== id)]);
    },
    forget: (id: string) => save(ids().filter((other) => other !== id)),
    sort: <Item>(items: ReadonlyArray<Item>, idOf: (item: Item) => string) => {
      const order = ids();
      const rank = (item: Item) => {
        const index = order.indexOf(idOf(item));
        return index === -1 ? order.length : index;
      };
      return items.toSorted((a, b) => rank(a) - rank(b));
    },
  };
};
