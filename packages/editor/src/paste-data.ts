import { EditorView } from "@codemirror/view";

export const pasteData = (paste: (data: DataTransfer) => boolean) =>
  EditorView.domEventHandlers({
    paste: ({ clipboardData }, view) =>
      clipboardData !== null && !view.state.readOnly && paste(clipboardData),
  });
