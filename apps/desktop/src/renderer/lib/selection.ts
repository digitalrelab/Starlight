import { createStore, useStore } from "@starlight/store";
import { type KeyboardEvent, type MouseEvent, useEffect, useEffectEvent } from "react";
import { isCommand } from "./list-keys.ts";

export interface Modifiers {
  readonly toggle: boolean;
  readonly extend: boolean;
}

interface State {
  readonly ids: ReadonlySet<string>;
  readonly anchor: string | undefined;
  readonly focus: string | undefined;
}

const EMPTY: State = { ids: new Set(), anchor: undefined, focus: undefined };

const only = (id: string): State => ({ ids: new Set([id]), anchor: id, focus: id });

export const createSelection = () => {
  let items: ReadonlyArray<string> = [];
  let positions = new Map<string, number>();
  const { get, set, subscribe } = createStore(EMPTY);
  const focusListeners = new Set<(index: number) => void>();

  const commit = (next: State) => {
    const moved = next.focus !== get().focus;
    set(next);
    const index = moved && next.focus !== undefined ? positions.get(next.focus) : undefined;
    if (index !== undefined) for (const listener of focusListeners) listener(index);
  };

  const present = (id: string | undefined) => (id !== undefined && positions.has(id) ? id : undefined);

  const followAll = (targets: ReadonlyArray<string>) => {
    const listed = targets
      .filter((id) => positions.has(id))
      .toSorted((a, b) => (positions.get(a) ?? 0) - (positions.get(b) ?? 0));
    const [first] = listed;
    if (first === undefined) return;
    const state = get();
    if (!listed.every((id) => state.ids.has(id)))
      commit({ ids: new Set(listed), anchor: first, focus: first });
    else if (state.focus === undefined || !listed.includes(state.focus)) commit({ ...state, focus: first });
  };

  return {
    get,
    subscribe,
    subscribeFocus: (listener: (index: number) => void) => {
      focusListeners.add(listener);
      return () => void focusListeners.delete(listener);
    },
    setItems: (next: ReadonlyArray<string>) => {
      const state = get();
      items = next;
      positions = new Map(next.map((id, index) => [id, index]));
      const ids = [...state.ids].filter((id) => positions.has(id));
      const anchor = present(state.anchor);
      const focus = present(state.focus);
      if (ids.length === state.ids.size && anchor === state.anchor && focus === state.focus) return;
      commit({ ids: new Set(ids), anchor, focus });
    },
    select: (index: number, { toggle, extend }: Modifiers) => {
      const id = items[index];
      if (id === undefined) return;
      const state = get();
      const anchor = state.anchor === undefined ? undefined : positions.get(state.anchor);
      if (extend && anchor !== undefined) {
        const range = items.slice(Math.min(anchor, index), Math.max(anchor, index) + 1);
        commit({ ids: new Set(toggle ? [...state.ids, ...range] : range), anchor: state.anchor, focus: id });
      } else if (toggle) {
        const ids = new Set(state.ids);
        if (!ids.delete(id)) ids.add(id);
        commit({ ids, anchor: id, focus: id });
      } else commit(only(id));
    },
    selectAll: (targets = items) => {
      const state = get();
      const anchor = targets.find((id) => id === state.anchor) ?? targets[0];
      commit({ ...state, ids: new Set(targets), anchor });
    },
    clear: () => {
      if (get().ids.size > 0) commit({ ...EMPTY, focus: get().focus });
    },
    follow: (id: string) => followAll([id]),
    followAll,
    has: (id: string) => get().ids.has(id),
    selectedCount: () => get().ids.size,
    itemCount: () => items.length,
    focusIndex: () => {
      const { focus } = get();
      return focus === undefined ? -1 : (positions.get(focus) ?? -1);
    },
  };
};

export type SelectionStore = ReturnType<typeof createSelection>;

export const useIsSelected = (selection: SelectionStore, id: string) =>
  useStore(selection, ({ ids }) => ids.has(id));

export const useSelectedIds = (selection: SelectionStore) => useStore(selection, ({ ids }) => ids);

export const useSelectedCount = (selection: SelectionStore) => useStore(selection, ({ ids }) => ids.size);

export const useSoleSelected = (selection: SelectionStore) =>
  useStore(selection, ({ ids }) => (ids.size === 1 ? ids.values().next().value : undefined));

export const useRevealFocus = (selection: SelectionStore, reveal: (index: number) => void, ready = true) => {
  const onFocus = useEffectEvent(reveal);
  useEffect(() => {
    if (!ready) return;
    const index = selection.focusIndex();
    if (index >= 0) onFocus(index);
    return selection.subscribeFocus((focused) => onFocus(focused));
  }, [selection, ready]);
};

export const modifiersOf = (event: MouseEvent): Modifiers => ({
  toggle: event.metaKey || event.ctrlKey,
  extend: event.shiftKey,
});

export const isPlain = (event: MouseEvent) => !event.metaKey && !event.ctrlKey && !event.shiftKey;

export const onSelectionKey = (event: KeyboardEvent, selection: SelectionStore) => {
  if (isCommand(event) && event.key.toLowerCase() === "a") selection.selectAll();
  else if (event.key === "Escape" && selection.selectedCount() > 0) selection.clear();
  else return false;
  event.preventDefault();
  return true;
};
