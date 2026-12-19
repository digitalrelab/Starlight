import { type RefObject, useEffect, useEffectEvent, useState } from "react";
import { selectionIn } from "./message-selection.ts";

const selectedIndexesIn = (list: Element) => {
  const selected = selectionIn(list)?.getRangeAt(0);
  if (!selected) return [];
  return [...list.querySelectorAll<HTMLElement>(":scope > [data-index]")]
    .filter((row) => selected.intersectsNode(row))
    .map(({ dataset: { index } }) => Number(index));
};

export const useSelectedRows = (list: RefObject<Element | null>, keys: ReadonlyArray<string>) => {
  const [firstId, setFirstId] = useState<string>();
  const [lastId, setLastId] = useState<string>();

  const update = useEffectEvent(() => {
    const selected = list.current ? selectedIndexesIn(list.current) : [];
    setFirstId(keys[selected[0] ?? -1]);
    setLastId(keys[selected.at(-1) ?? -1]);
  });

  useEffect(() => {
    const onSelectionChange = () => update();
    document.addEventListener("selectionchange", onSelectionChange);
    return () => document.removeEventListener("selectionchange", onSelectionChange);
  }, []);

  if (firstId === undefined || lastId === undefined) return [];
  const first = keys.indexOf(firstId);
  if (first < 0) return [];
  const last = keys.indexOf(lastId, first);
  return Array.from({ length: last - first + 1 }, (_, offset) => first + offset);
};
