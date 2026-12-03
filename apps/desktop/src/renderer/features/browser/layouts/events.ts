import type { Entry } from "@starlight/client";
import type { KeyboardEvent, MouseEvent, ReactElement } from "react";
import { useTransfer } from "#renderer/features/browser/moving/transfer.ts";
import { selectionId } from "#renderer/features/browser/selection.ts";
import { listTarget, type Step } from "#renderer/lib/list-keys.ts";
import { isPlain, modifiersOf, onSelectionKey, useIsSelected } from "#renderer/lib/selection.ts";
import type { LayoutProps } from "./types.ts";

export type ItemHandlers = Pick<LayoutProps, "selection" | "scope" | "onHover">;

export interface ItemProps extends ItemHandlers {
  readonly index: number;
  readonly entry: Entry;
  readonly location: string | undefined;
  readonly field: ReactElement | undefined;
}

export const useItem = ({ index, entry, field, selection, scope, onHover }: ItemProps, gap = 0) => {
  const selected = useIsSelected(selection, selectionId(entry));
  const ref = useTransfer(entry, scope, { movable: !field, gap });
  return {
    selected,
    props: {
      ref,
      role: "option",
      "aria-selected": selected,
      "data-index": index,
      onClick: (event: MouseEvent) => selection.select(index, modifiersOf(event)),
      onPointerEnter: () => onHover(index),
      onPointerLeave: () => onHover(null),
    },
  };
};

interface ListHandlers extends Pick<LayoutProps, "selection" | "onOpen"> {
  readonly entries: ReadonlyArray<Entry>;
}

export const chosenEntry = ({ entries, selection }: Pick<ListHandlers, "entries" | "selection">) => {
  const entry = entries[selection.focusIndex()];
  return entry && selection.has(selectionId(entry)) ? entry : undefined;
};

export const onListKey = (event: KeyboardEvent, list: ListHandlers, step: Step) => {
  const { selection } = list;
  if (onSelectionKey(event, selection)) return;
  if (event.key === "Enter") {
    const entry = chosenEntry(list);
    if (entry) list.onOpen(entry);
  } else {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const from = selection.focusIndex();
    const last = selection.itemCount() - 1;
    const to = listTarget(event.key, from, last, step);
    if (to === undefined) return;
    if (to !== from) selection.select(to, { toggle: false, extend: event.shiftKey });
  }
  event.preventDefault();
};

const itemIndexAt = (target: EventTarget) => {
  const item = target instanceof Element ? target.closest<HTMLElement>("[data-index]") : null;
  return item ? Number(item.dataset["index"]) : null;
};

export const itemAt = <T>(target: EventTarget, items: ReadonlyArray<T> | undefined) => {
  const index = itemIndexAt(target);
  const item = index === null ? undefined : items?.[index];
  return index !== null && item !== undefined ? { index, item } : undefined;
};

const LIST = "[role=listbox]";

export const listOf = (element: Element) => element.closest<HTMLElement>(LIST);

export const listIn = (container: Element) => container.querySelector<HTMLElement>(LIST);

export const listProps = (list: ListHandlers, step: Step) => ({
  tabIndex: 0,
  role: "listbox",
  "aria-multiselectable": true,
  onKeyDown: (event: KeyboardEvent) => onListKey(event, list, step),
  onClick: (event: MouseEvent) => {
    if (itemIndexAt(event.target) === null && isPlain(event)) list.selection.clear();
  },
});
