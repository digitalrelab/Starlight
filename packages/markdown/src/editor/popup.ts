import type { StateField } from "@codemirror/state";
import { EditorView, getTooltip, showTooltip, type Tooltip, tooltips, ViewPlugin } from "@codemirror/view";
import { createStore, type ReadableStore } from "@starlight/store";

const POPUP = "md-popup";
const OUT_OF_VIEW = new DOMRect();

export type PopupHost = () => HTMLElement | undefined;

export interface ActivePopup {
  readonly host: PopupHost;
  readonly dismiss: () => void;
}

export type FindAnchor = (view: EditorView) => Element | null;

export const isInPopup = (element: Element | null) => element?.closest(`.${POPUP}`) != null;

export const popupAt = (pos: number): Tooltip => ({
  pos,
  create: () => {
    const dom = document.createElement("div");
    dom.className = POPUP;
    return { dom };
  },
});

export const popupAbove = (pos: number, gap: number, findAnchor: FindAnchor): Tooltip => {
  const popup = popupAt(pos);
  return {
    ...popup,
    above: true,
    create: (view) => ({
      ...popup.create(view),
      offset: { x: 0, y: gap },
      getCoords: () => findAnchor(view)?.getBoundingClientRect() ?? OUT_OF_VIEW,
    }),
  };
};

export const publishPopup = <Value extends { readonly tooltip: Tooltip }, Active extends ActivePopup>(
  field: StateField<Value | null>,
  activeOf: (view: EditorView, value: Value, host: PopupHost) => Active,
) => {
  const published = createStore<{ readonly view: EditorView; readonly active: Active } | null>(null);
  const store: ReadableStore<Active | null> = {
    get: () => published.get()?.active ?? null,
    subscribe: published.subscribe,
  };
  const extension = [
    field,
    showTooltip.from(field, (value) => value?.tooltip ?? null),
    tooltips({ parent: document.body }),
    EditorView.updateListener.of(({ view, state, startState }) => {
      const value = state.field(field);
      if (value === startState.field(field)) return;
      published.set(
        value && { view, active: activeOf(view, value, () => getTooltip(view, value.tooltip)?.dom) },
      );
    }),
    ViewPlugin.define((view) => ({
      destroy: () => {
        if (published.get()?.view === view) published.set(null);
      },
    })),
  ];
  return { extension, store };
};
