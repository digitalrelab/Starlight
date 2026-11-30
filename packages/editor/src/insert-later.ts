import type { EditorState, Text } from "@codemirror/state";
import { type EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";
import { spaceAfter } from "./inline.ts";

interface Range {
  readonly from: number;
  readonly to: number;
}

interface Placed extends Range {
  readonly insert: Text;
  readonly caret: number;
}

export type Placement = (state: EditorState, selected: Range, text: string) => Placed;

const inline: Placement = (state, { to: at }, text) => {
  const lead = spaceAfter(state.sliceDoc(state.doc.lineAt(at).from, at));
  const spaced = state.sliceDoc(at, at + 1) === " ";
  const insert = state.toText(`${lead}${text}${spaced ? "" : " "}`);
  return { from: at, to: at, insert, caret: at + insert.length + Number(spaced) };
};

export const replaceSelected: Placement = (state, { from, to }, text) => {
  const insert = state.toText(text);
  return { from, to, insert, caret: from + insert.length };
};

class PendingInserts {
  readonly #pending = new Set<{ selected: Range }>();

  constructor(readonly view: EditorView) {}

  async insert(text: Promise<string>, place: Placement) {
    const { view } = this;
    const pending: { selected: Range } = { selected: view.state.selection.main };
    this.#pending.add(pending);
    const ready = await text;
    if (!this.#pending.delete(pending) || ready === "") return;
    const { selected } = pending;
    const { from, to, insert, caret } = place(view.state, selected, ready);
    const following = [...this.#pending].filter((other) => other.selected.to === selected.to);
    view.dispatch({
      changes: { from, to, insert },
      ...(view.state.selection.main.to === selected.to && {
        selection: { anchor: caret },
        scrollIntoView: true,
      }),
      userEvent: "insert",
    });
    const end = from + insert.length;
    for (const other of following) other.selected = { from: end, to: end };
  }

  update({ changes }: ViewUpdate) {
    for (const pending of this.#pending) {
      const { from, to } = pending.selected;
      const end = changes.mapPos(to, -1);
      pending.selected = { from: changes.touchesRange(from, to) ? end : changes.mapPos(from), to: end };
    }
  }

  destroy() {
    this.#pending.clear();
  }
}

export const pendingInserts = ViewPlugin.fromClass(PendingInserts);

export const insertLater = (view: EditorView, text: Promise<string>, place = inline) => {
  view.focus();
  void view.plugin(pendingInserts)?.insert(text, place);
};
