import { type EditorState, Facet } from "@codemirror/state";
import { Decoration, EditorView, keymap, WidgetType } from "@codemirror/view";

export interface Suggestion {
  readonly text: string;
  readonly dismiss: () => void;
}

export const suggested = Facet.define<Suggestion, Suggestion | undefined>({
  combine: ([suggestion]) => suggestion,
});

const shownIn = (state: EditorState) => {
  const suggestion = state.facet(suggested);
  const { length } = state.doc;
  if (!suggestion || length >= suggestion.text.length) return null;
  if (length === 0) return suggestion;
  const { text, dismiss } = suggestion;
  if (text.slice(0, length).toLowerCase() !== state.sliceDoc().toLowerCase()) return null;
  return { text: text.slice(length), dismiss };
};

const whileShown = (run: (view: EditorView, suggestion: Suggestion) => void) => (view: EditorView) => {
  const suggestion = shownIn(view.state);
  if (!suggestion || view.composing) return false;
  run(view, suggestion);
  return true;
};

const accept = whileShown((view, { text }) => {
  const from = view.state.doc.length;
  view.dispatch({
    changes: { from, insert: text },
    selection: { anchor: from + text.length },
    scrollIntoView: true,
    userEvent: "insert",
  });
});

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
    const suggestion = shownIn(state);
    if (!suggestion) return Decoration.none;
    const { length } = state.doc;
    const widget = new Remainder(suggestion.text, length === 0);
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
