import { EditorView } from "@codemirror/view";

const filesIn = (clipboard: DataTransfer | null) =>
  clipboard && clipboard.getData("text/plain") === "" ? [...clipboard.files] : [];

export const pasteFiles = (paste: (files: ReadonlyArray<File>) => boolean) =>
  EditorView.domEventHandlers({
    paste: ({ clipboardData }, view) => {
      const files = view.state.readOnly ? [] : filesIn(clipboardData);
      return files.length > 0 && paste(files);
    },
  });
