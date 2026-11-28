import type { Entry } from "@starlight/client";
import type { KeyboardEvent, MouseEvent, ReactElement } from "react";
import { useTransfer } from "#renderer/features/browser/moving/transfer.ts";
import { type Modifiers, selectionId, useIsSelected } from "#renderer/features/browser/selection.ts";
import { listTarget, type Step } from "#renderer/lib/list-keys.ts";
import type { LayoutProps } from "./types.ts";

export type ItemHandlers = Pick<LayoutProps, "selection" | "carry" | "onHover" | "onOpen">;

export interface ItemProps extends ItemHandlers {
  readonly index: number;
  readonly entry: Entry;
  readonly field: ReactElement | undefined;
}

export const modifiersOf = (event: MouseEvent): Modifiers => ({
  toggle: event.metaKey || event.ctrlKey,
  extend: event.shiftKey,
});

export const isPlain = (event: MouseEvent) => !event.metaKey && !event.ctrlKey && !event.shiftKey;

export const useItem = ({ index, entry, field, selection, carry, onHover, onOpen }: ItemProps) => {
  const selected = useIsSelected(selection, selectionId(entry));
  const ref = useTransfer(entry, { carry: field ? null : carry });
  return {
    selected,
    props: {
      ref,
      role: "option",
      "aria-selected": selected,
      "data-index": index,
      onClick: (event: MouseEvent) => selection.select(index, modifiersOf(event)),
      onDoubleClick: (event: MouseEvent) => {
        if (isPlain(event)) onOpen(entry);
      },
      onPointerEnter: () => onHover(index),
      onPointerLeave: () => onHover(null),
    },
  };
};

type ListHandlers = Pick<LayoutProps, "entries" | "selection" | "onOpen">;

export const chosenEntry = ({ entries, selection }: Pick<ListHandlers, "entries" | "selection">) => {
  const entry = entries[selection.focusIndex()];
  return entry && selection.has(selectionId(entry)) ? entry : undefined;
};

export const onListKey = (event: KeyboardEvent, list: ListHandlers, step: Step) => {
  const { selection } = list;
  const mod = event.metaKey || event.ctrlKey;
  if (event.key === "Enter") {
    const entry = chosenEntry(list);
    if (entry) list.onOpen(entry);
  } else if (mod && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "a")
    selection.selectAll();
  else if (event.key === "Escape" && selection.selectedCount() > 0) selection.clear();
  else {
    if (mod || event.altKey) return;
    const from = selection.focusIndex();
    const last = selection.itemCount() - 1;
    const to = listTarget(event.key, from, last, step);
    if (to === undefined) return;
    if (to !== from) selection.select(to, { toggle: false, extend: event.shiftKey });
  }
  event.preventDefault();
};

export const itemIndexAt = (target: EventTarget) => {
  const item = target instanceof Element ? target.closest<HTMLElement>("[data-index]") : null;
  return item ? Number(item.dataset["index"]) : null;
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
