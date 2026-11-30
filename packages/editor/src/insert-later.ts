import type { EditorState, Text } from "@codemirror/state";
import { type EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";
import { spaceAfter } from "./inline.ts";

interface Placed {
  readonly from: number;
  readonly to: number;
  readonly insert: Text;
  readonly caret: number;
}

export type Placement = (state: EditorState, at: number, text: string, selectedFrom: number) => Placed;

const inline: Placement = (state, at, text) => {
  const lead = spaceAfter(state.sliceDoc(state.doc.lineAt(at).from, at));
  const spaced = state.sliceDoc(at, at + 1) === " ";
  const insert = state.toText(`${lead}${text}${spaced ? "" : " "}`);
  return { from: at, to: at, insert, caret: at + insert.length + Number(spaced) };
};

export const replaceSelected: Placement = (state, at, text, selectedFrom) => {
  const insert = state.toText(text);
  return { from: selectedFrom, to: at, insert, caret: selectedFrom + insert.length };
};

class PendingInserts {
  readonly #pending = new Set<{ selectedFrom: number; at: number }>();

  constructor(readonly view: EditorView) {}

  async insert(text: Promise<string>, place: Placement) {
    const { view } = this;
    const { from: selectedFrom, to: selectedTo } = view.state.selection.main;
    const pending = { selectedFrom, at: selectedTo };
    this.#pending.add(pending);
    const ready = await text;
    if (!this.#pending.delete(pending) || ready === "") return;
    const { at } = pending;
    const { from, to, insert, caret } = place(view.state, at, ready, pending.selectedFrom);
    const following = [...this.#pending].filter((other) => other.at === at);
    view.dispatch({
      changes: { from, to, insert },
      ...(view.state.selection.main.to === at && { selection: { anchor: caret }, scrollIntoView: true }),
      userEvent: "insert",
    });
    for (const other of following) other.selectedFrom = other.at = from + insert.length;
  }

  update({ changes }: ViewUpdate) {
    for (const pending of this.#pending) {
      pending.at = changes.mapPos(pending.at, -1);
      pending.selectedFrom = Math.min(changes.mapPos(pending.selectedFrom, 1), pending.at);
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
