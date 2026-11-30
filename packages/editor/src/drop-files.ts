import { dropTargetForExternal } from "@atlaskit/pragmatic-drag-and-drop/adapter/drop-target-for-external";
import { containsFiles } from "@atlaskit/pragmatic-drag-and-drop/utils/contains-files";
import { getFiles } from "@atlaskit/pragmatic-drag-and-drop/utils/get-files";
import { StateEffect, StateField } from "@codemirror/state";
import { Decoration, EditorView, ViewPlugin } from "@codemirror/view";

const aimed = StateEffect.define<number | null>();

const aimedLine = Decoration.line({ class: "cm-drop-line" });

const aim = StateField.define<number | null>({
  create: () => null,
  update: (at, { changes, effects }) => {
    const latest = effects.findLast((effect) => effect.is(aimed));
    if (latest) return latest.value;
    return at === null ? null : changes.mapPos(at);
  },
  provide: (self) =>
    EditorView.decorations.compute([self, "doc"], (state) => {
      const at = state.field(self);
      return at === null ? Decoration.none : Decoration.set(aimedLine.range(state.doc.lineAt(at).from));
    }),
});

export const dropFiles = (drop: (files: ReadonlyArray<File>) => void) => [
  aim,
  ViewPlugin.define((view) => {
    const lineEndAt = (y: number) => view.lineBlockAtHeight(y - view.documentTop).to;
    const aimAt = (at: number | null) => {
      if (view.state.field(aim) !== at) view.dispatch({ effects: aimed.of(at) });
    };
    return {
      destroy: dropTargetForExternal({
        element: view.dom,
        canDrop: (drag) => containsFiles(drag) && !view.state.readOnly,
        onDrag: ({ location }) => aimAt(lineEndAt(location.current.input.clientY)),
        onDragLeave: () => aimAt(null),
        onDrop: ({ source, location }) => {
          view.dispatch({
            selection: { anchor: lineEndAt(location.current.input.clientY) },
            effects: aimed.of(null),
          });
          drop(getFiles({ source }));
        },
      }),
    };
  }),
];
