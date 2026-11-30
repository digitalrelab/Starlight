import { Annotation } from "@codemirror/state";
import { type EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";

const NO_SPACE_AFTER = /(?:^|[\s([{“‘])["']?$/;

const insertedLater = Annotation.define<boolean>();

class PendingInserts {
  readonly #pending = new Set<{ at: number }>();

  constructor(readonly view: EditorView) {}

  async insert(text: Promise<string>) {
    const { view } = this;
    const pending = { at: view.state.selection.main.to };
    this.#pending.add(pending);
    const ready = await text;
    if (!this.#pending.delete(pending) || ready === "") return;
    const { at } = pending;
    const { state } = view;
    const lead = NO_SPACE_AFTER.test(state.sliceDoc(state.doc.lineAt(at).from, at)) ? "" : " ";
    const spaced = state.sliceDoc(at, at + 1) === " ";
    const insert = state.toText(`${lead}${ready}${spaced ? "" : " "}`);
    view.dispatch({
      changes: { from: at, insert },
      ...(state.selection.main.to === at && {
        selection: { anchor: at + insert.length + Number(spaced) },
      }),
      annotations: insertedLater.of(true),
      scrollIntoView: true,
      userEvent: "input",
    });
  }

  update({ changes, transactions }: ViewUpdate) {
    const side = transactions.some((each) => each.annotation(insertedLater)) ? 1 : -1;
    for (const pending of this.#pending) pending.at = changes.mapPos(pending.at, side);
  }

  destroy() {
    this.#pending.clear();
  }
}

export const pendingInserts = ViewPlugin.fromClass(PendingInserts);

export const insertLater = (view: EditorView, text: Promise<string>) => {
  view.focus();
  void view.plugin(pendingInserts)?.insert(text);
};
