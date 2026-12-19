import { type EditorState, Facet } from "@codemirror/state";
import { Decoration, EditorView, keymap, WidgetType } from "@codemirror/view";

export interface Suggestion {
  readonly text: string;
  readonly dismiss: () => void;
}

export const suggested = Facet.define<Suggestion, Suggestion | undefined>({
  combine: ([suggestion]) => suggestion,
});

const remainderIn = (state: EditorState) => {
  const text = state.facet(suggested)?.text ?? "";
  const { length } = state.doc;
  const matches = length < text.length && text.toLowerCase().startsWith(state.sliceDoc().toLowerCase());
  return matches ? text.slice(length) : "";
};

const whileShown = (run: (view: EditorView, suggestion: Suggestion) => void) => (view: EditorView) => {
  const suggestion = view.state.facet(suggested);
  if (!suggestion || view.composing || remainderIn(view.state) === "") return false;
  run(view, suggestion);
  return true;
};

const accept = whileShown((view, { text }) =>
  view.dispatch({
    changes: { from: 0, to: view.state.doc.length, insert: text },
    selection: { anchor: text.length },
    scrollIntoView: true,
    userEvent: "insert",
  }),
);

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
    key.addEventListener("mousedown", (event) => event.preventDefault());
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
}

export const suggestions = [
  EditorView.decorations.compute(["doc", suggested], (state) => {
    const text = remainderIn(state);
    if (text === "") return Decoration.none;
    const { length } = state.doc;
    const widget = new Remainder(text, length === 0);
    return Decoration.set(Decoration.widget({ widget, side: 1 }).range(length));
  }),
  EditorView.contentAttributes.compute([suggested], (state): Record<string, string> => {
    const suggestion = state.facet(suggested);
    return suggestion ? { "aria-placeholder": suggestion.text } : {};
  }),
  keymap.of([
    { key: "Tab", run: accept },
    { key: "Escape", stopPropagation: true, run: whileShown((_, { dismiss }) => dismiss()) },
  ]),
];
