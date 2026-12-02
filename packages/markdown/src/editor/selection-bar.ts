import { Prec, StateEffect, StateField } from "@codemirror/state";
import { EditorView, keymap, type Tooltip, ViewPlugin, type ViewUpdate } from "@codemirror/view";
import { type ActivePopup, OUT_OF_VIEW, popupAt, publishPopup } from "./popup.ts";

const GAP = 8;

export interface ActiveSelection extends ActivePopup {
  readonly text: string;
}

interface Bar {
  readonly from: number;
  readonly to: number;
  readonly tooltip: Tooltip;
}

const tooltipAt = (head: number, above: boolean): Tooltip => {
  const popup = popupAt(head);
  return {
    ...popup,
    above,
    create: (view) => {
      const created = popup.create(view);
      const centered = (pos: number) => {
        const at = view.coordsAtPos(pos, above ? 1 : -1) ?? OUT_OF_VIEW;
        const shift = created.dom.offsetWidth / 2;
        return { left: at.left - shift, right: at.right - shift, top: at.top, bottom: at.bottom };
      };
      return { ...created, offset: { x: 0, y: GAP }, getCoords: centered };
    },
  };
};

export const createSelectionBar = () => {
  const barChanged = StateEffect.define<Bar | null>();

  const field = StateField.define<Bar | null>({
    create: () => null,
    update: (bar, tr) => {
      const change = tr.effects.findLast((effect) => effect.is(barChanged));
      if (change) return change.value;
      if (!bar || tr.docChanged) return null;
      const { from, to } = tr.state.selection.main;
      return from === bar.from && to === bar.to ? bar : null;
    },
  });

  const dismiss = (view: EditorView) => {
    if (view.state.field(field) === null) return false;
    view.dispatch({ effects: barChanged.of(null) });
    return true;
  };

  const show = (view: EditorView) => {
    const { from, to, head, anchor, empty } = view.state.selection.main;
    if (!empty)
      view.dispatch({ effects: barChanged.of({ from, to, tooltip: tooltipAt(head, head < anchor) }) });
  };

  const pointerSelection = ViewPlugin.fromClass(
    class {
      #press: AbortController | null = null;
      #selected = false;
      #frame = 0;

      constructor(readonly view: EditorView) {}

      press() {
        if (this.#press) return;
        this.#press = new AbortController();
        this.#selected = false;
        cancelAnimationFrame(this.#frame);
        const options = { capture: true, signal: this.#press.signal };
        window.addEventListener("pointerup", this.#release, options);
        window.addEventListener("pointercancel", this.#release, options);
      }

      readonly #release = () => {
        this.#press?.abort();
        this.#press = null;
        if (this.#selected) this.#frame = requestAnimationFrame(() => show(this.view));
      };

      update({ transactions }: ViewUpdate) {
        if (this.#press && transactions.some((tr) => tr.isUserEvent("select.pointer"))) this.#selected = true;
      }

      destroy() {
        this.#press?.abort();
        cancelAnimationFrame(this.#frame);
      }
    },
    {
      eventObservers: {
        pointerdown({ button }) {
          if (button === 0) this.press();
        },
      },
    },
  );

  const { extension, store } = publishPopup(field, (view, { from, to }, host): ActiveSelection => ({
    host,
    text: view.state.sliceDoc(from, to),
    dismiss: () => void dismiss(view),
  }));

  return {
    store,
    extension: [
      extension,
      pointerSelection,
      Prec.highest(keymap.of([{ key: "Escape", run: dismiss }])),
      EditorView.domEventObservers({ blur: (_event, view) => void dismiss(view) }),
    ],
  };
};
