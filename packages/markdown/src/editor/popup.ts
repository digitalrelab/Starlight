import type { StateField } from "@codemirror/state";
import {
  EditorView,
  getTooltip,
  showTooltip,
  type Tooltip,
  tooltips,
  type TooltipView,
  ViewPlugin,
} from "@codemirror/view";
import { createStore, type ReadableStore } from "@starlight/store";

export type PopupHost = () => HTMLElement | undefined;

export interface ActivePopup {
  readonly host: PopupHost;
  readonly dismiss: () => void;
}

const createPopup = (): TooltipView => {
  const dom = document.createElement("div");
  dom.className = "md-popup";
  return { dom };
};

export const popupAt = (pos: number): Tooltip => ({ pos, create: () => createPopup() });

export const popupAbove = (
  pos: number,
  gap: number,
  anchorIn: (view: EditorView) => Element | null,
): Tooltip => ({
  pos,
  above: true,
  create: (view) => ({
    ...createPopup(),
    offset: { x: 0, y: gap },
    getCoords: () => anchorIn(view)?.getBoundingClientRect() ?? new DOMRect(),
  }),
});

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
