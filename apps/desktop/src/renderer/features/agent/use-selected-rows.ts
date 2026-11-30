import { type RefObject, useEffect, useEffectEvent, useState } from "react";
import { selectionIn } from "./message-selection.ts";

interface Row {
  readonly id: string;
}

const selectedIndexesIn = (list: Element) => {
  const selected = selectionIn(list)?.getRangeAt(0);
  return [...list.querySelectorAll<HTMLElement>(":scope > [data-index]")]
    .filter((row) => selected?.intersectsNode(row))
    .map(({ dataset: { index } }) => Number(index));
};

export const useSelectedRows = (list: RefObject<Element | null>, rows: ReadonlyArray<Row>) => {
  const [firstId, setFirstId] = useState<string>();
  const [lastId, setLastId] = useState<string>();

  const update = useEffectEvent(() => {
    const selected = list.current ? selectedIndexesIn(list.current) : [];
    setFirstId(rows[selected[0] ?? -1]?.id);
    setLastId(rows[selected.at(-1) ?? -1]?.id);
  });

  useEffect(() => {
    const onSelectionChange = () => update();
    document.addEventListener("selectionchange", onSelectionChange);
    return () => document.removeEventListener("selectionchange", onSelectionChange);
  }, []);

  const first = rows.findIndex(({ id }) => id === firstId);
  const last = rows.findIndex(({ id }) => id === lastId);
  return first < 0 ? [] : Array.from({ length: last - first + 1 }, (_, offset) => first + offset);
};
