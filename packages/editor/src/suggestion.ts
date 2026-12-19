import { type EditorState, Facet } from "@codemirror/state";
import { Decoration, EditorView, keymap, WidgetType } from "@codemirror/view";

export const suggestedText = Facet.define<string, string>({ combine: ([text = ""]) => text });

const remainderIn = (state: EditorState) => {
  const suggestion = state.facet(suggestedText);
  const { length } = state.doc;
  if (length >= suggestion.length) return "";
  const matches = suggestion.toLowerCase().startsWith(state.sliceDoc().toLowerCase());
  return matches ? suggestion.slice(length) : "";
};

const accept = (view: EditorView) => {
  if (view.composing || remainderIn(view.state) === "") return false;
  const suggestion = view.state.facet(suggestedText);
  view.dispatch({
    changes: { from: 0, to: view.state.doc.length, insert: suggestion },
    selection: { anchor: suggestion.length },
    scrollIntoView: true,
    userEvent: "insert",
  });
  return true;
};

class Remainder extends WidgetType {
  constructor(
    readonly text: string,
    readonly whole: boolean,
  ) {
    super();
  }

  override eq({ text, whole }: Remainder) {
    return text === this.text && whole === this.whole;
  }

  toDOM(view: EditorView) {
    const key = document.createElement("button");
    key.type = "button";
    key.tabIndex = -1;
    key.className = "cm-suggestion-key";
    key.textContent = "⇥";
    key.addEventListener("pointerdown", (event) => event.preventDefault());
    key.addEventListener("click", () => {
      accept(view);
      view.focus();
    });
    const remainder = document.createElement("span");
    remainder.className = "cm-suggestion";
    remainder.toggleAttribute("data-whole", this.whole);
    remainder.setAttribute("aria-hidden", "true");
    remainder.append(this.text, key);
    return remainder;
  }

  override coordsAt(dom: HTMLElement) {
    const range = document.createRange();
    range.selectNodeContents(dom.firstChild ?? dom);
    const [first] = range.getClientRects();
    if (!first) return null;
    const { left, top, bottom } = first;
    return { left, right: left, top, bottom };
  }

  override ignoreEvent(event: Event) {
    return event.target instanceof Element && event.target.closest("button") !== null;
  }
}

const decorations = EditorView.decorations.compute(["doc", suggestedText], (state) => {
  const text = remainderIn(state);
  if (text === "") return Decoration.none;
  const { length } = state.doc;
  return Decoration.set(
    Decoration.widget({ widget: new Remainder(text, length === 0), side: 1 }).range(length),
  );
});

const description = EditorView.contentAttributes.compute([suggestedText], (state): Record<string, string> => {
  const suggestion = state.facet(suggestedText);
  return suggestion === "" ? {} : { "aria-placeholder": suggestion };
});

export const suggestions = (dismiss: () => void) => [
  decorations,
  description,
  keymap.of([
    { key: "Tab", run: accept },
    {
      key: "Escape",
      stopPropagation: true,
      run: (view) => {
        if (view.composing || remainderIn(view.state) === "") return false;
        dismiss();
        return true;
      },
    },
  ]),
];
