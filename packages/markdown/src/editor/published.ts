import type { StateField } from "@codemirror/state";
import { EditorView, ViewPlugin } from "@codemirror/view";
import { createStore, type ReadableStore } from "@starlight/store";

export const publishField = <Value, Published>(
  field: StateField<Value | null>,
  publish: (view: EditorView, value: Value) => Published,
) => {
  const store = createStore<{ readonly view: EditorView; readonly published: Published } | null>(null);
  const readable: ReadableStore<Published | null> = {
    get: () => store.get()?.published ?? null,
    subscribe: store.subscribe,
  };
  const extension = [
    EditorView.updateListener.of(({ view, state, startState }) => {
      const value = state.field(field);
      if (value === startState.field(field)) return;
      store.set(value === null ? null : { view, published: publish(view, value) });
    }),
    ViewPlugin.define((view) => ({
      destroy: () => {
        if (store.get()?.view === view) store.set(null);
      },
    })),
  ];
  return { extension, store: readable };
};
