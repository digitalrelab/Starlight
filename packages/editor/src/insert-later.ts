import type { EditorState, Text } from "@codemirror/state";
import { type EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";

const NO_SPACE_AFTER = /(?:^|[\s([{“‘])["']?$/;

interface Placed {
  readonly from: number;
  readonly to: number;
  readonly insert: Text;
  readonly caret: number;
}

export type Placement = (state: EditorState, at: number, text: string) => Placed;

const inline: Placement = (state, at, text) => {
  const lead = NO_SPACE_AFTER.test(state.sliceDoc(state.doc.lineAt(at).from, at)) ? "" : " ";
  const spaced = state.sliceDoc(at, at + 1) === " ";
  const insert = state.toText(`${lead}${text}${spaced ? "" : " "}`);
  return { from: at, to: at, insert, caret: at + insert.length + Number(spaced) };
};

class PendingInserts {
  readonly #pending = new Set<{ at: number }>();

  constructor(readonly view: EditorView) {}

  async insert(text: Promise<string>, place: Placement) {
    const { view } = this;
    const pending = { at: view.state.selection.main.to };
    this.#pending.add(pending);
    const ready = await text;
    if (!this.#pending.delete(pending) || ready === "") return;
    const { at } = pending;
    const { from, to, insert, caret } = place(view.state, at, ready);
    const following = [...this.#pending].filter((other) => other.at === at);
    view.dispatch({
      changes: { from, to, insert },
      ...(view.state.selection.main.to === at && { selection: { anchor: caret } }),
      scrollIntoView: true,
      userEvent: "insert",
    });
    for (const other of following) other.at = from + insert.length;
  }

  update({ changes }: ViewUpdate) {
    for (const pending of this.#pending) pending.at = changes.mapPos(pending.at, -1);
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
