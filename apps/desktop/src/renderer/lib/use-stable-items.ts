import { useState } from "react";

export const useStableItems = <Item>(items: ReadonlyArray<Item>): ReadonlyArray<Item> => {
  const [latest, setLatest] = useState(items);
  const unchanged =
    items.length === latest.length && items.every((item, index) => Object.is(item, latest[index]));
  if (!unchanged) setLatest(items);
  return unchanged ? latest : items;
};
