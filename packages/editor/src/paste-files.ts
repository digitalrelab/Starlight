import { Annotation } from "@codemirror/state";
import { type EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";

const filesIn = (clipboard: DataTransfer | null) =>
  clipboard && clipboard.getData("text/plain") === "" ? [...clipboard.files] : [];

const filePaste = Annotation.define<boolean>();

class FilePastes {
  readonly #pending = new Set<{ at: number }>();

  constructor(readonly view: EditorView) {}

  async insert(reading: Promise<string>) {
    const { view } = this;
    const paste = { at: view.state.selection.main.to };
    this.#pending.add(paste);
    const text = await reading;
    if (!this.#pending.delete(paste) || text === "") return;
    const { at } = paste;
    const insert = view.state.toText(text);
    view.dispatch({
      changes: { from: at, insert },
      ...(view.state.selection.main.to === at && { selection: { anchor: at + insert.length } }),
      annotations: filePaste.of(true),
      scrollIntoView: true,
      userEvent: "input.paste",
    });
  }

  update({ changes, transactions }: ViewUpdate) {
    const side = transactions.some((each) => each.annotation(filePaste)) ? 1 : -1;
    for (const paste of this.#pending) paste.at = changes.mapPos(paste.at, side);
  }

  destroy() {
    this.#pending.clear();
  }
}

export const pasteFiles = (read: (files: ReadonlyArray<File>) => Promise<string> | undefined) =>
  ViewPlugin.fromClass(FilePastes, {
    eventHandlers: {
      paste({ clipboardData }, view) {
        const files = view.state.readOnly ? [] : filesIn(clipboardData);
        const reading = files.length > 0 ? read(files) : undefined;
        if (reading) void this.insert(reading);
        return reading !== undefined;
      },
    },
  });
