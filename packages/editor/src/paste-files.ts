import { EditorView } from "@codemirror/view";
import { insertLater } from "./insert-later.ts";

const filesIn = (clipboard: DataTransfer | null) =>
  clipboard && clipboard.getData("text/plain") === "" ? [...clipboard.files] : [];

export const pasteFiles = (read: (files: ReadonlyArray<File>) => Promise<string> | undefined) =>
  EditorView.domEventHandlers({
    paste: ({ clipboardData }, view) => {
      const files = view.state.readOnly ? [] : filesIn(clipboardData);
      const text = files.length > 0 ? read(files) : undefined;
      if (text) insertLater(view, text);
      return text !== undefined;
    },
  });
