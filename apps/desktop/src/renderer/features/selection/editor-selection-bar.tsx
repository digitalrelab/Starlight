import { type EntryRef, promptTitle } from "@starlight/client";
import { type ActiveSelection, createSelectionBar } from "@starlight/markdown/editor";
import { type ReadableStore, useStore } from "@starlight/store";
import { cn, floatingBarEntrance } from "@starlight/ui";
import { useState } from "react";
import { EditorPopup } from "#renderer/features/editor/editor-popup.tsx";
import { SelectionActions, type Taken } from "./selection-actions.tsx";

interface Props {
  readonly store: ReadableStore<ActiveSelection | null>;
  readonly projectId: string;
  readonly file: EntryRef;
}

const Bar = ({ store, projectId, file }: Props) => {
  const selection = useStore(store);
  if (!selection) return null;
  const take = (use: (taken: Taken) => void) => {
    selection.dismiss();
    use({ title: promptTitle(selection.text, 0), text: selection.text });
  };
  return (
    <EditorPopup
      popup={selection}
      role="group"
      aria-label="Selected text"
      className={cn("flex min-w-0 items-center gap-1 p-1.5 select-none", floatingBarEntrance)}
      onMouseDown={(event) => event.preventDefault()}
    >
      <SelectionActions
        projectId={projectId}
        origin={{ _tag: "File", projectId, ref: file }}
        shortcuts={false}
        take={take}
      />
    </EditorPopup>
  );
};

export const useEditorSelectionBar = (projectId: string, file: EntryRef) => {
  const [{ extension, store }] = useState(createSelectionBar);
  return { extension, element: <Bar store={store} projectId={projectId} file={file} /> };
};
