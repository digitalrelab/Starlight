import { type EditorState, type Range, StateField } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView } from "@codemirror/view";
import { selectedLinks } from "#editor/hosted-links.ts";
import { embedActions, embedEditing } from "./editing.ts";
import { caretBlock, type EmbedLine, embedsField } from "./lines.ts";
import { createEmbedHosts, EmbedWidget } from "./widget.ts";

export { EMBED_OPENER, insertEmbed, insertEmbedsLater, insertMarkdownLater } from "./lines.ts";
export { EMBED_CONTROLS, type EmbedLink, isOnEmbedControls } from "./widget.ts";

const blockLine = Decoration.line({ class: "md-embed-line" });

interface Drawn {
  readonly blocks: DecorationSet;
  readonly previews: DecorationSet;
  readonly hidesCaret: boolean;
}

export const embedBlocks = (recognizes: (url: string) => boolean) => {
  const field = embedsField(recognizes);
  const hosts = createEmbedHosts(embedActions(field));

  const draw = (state: EditorState): Drawn => {
    const { lines, blocks } = state.field(field);
    const caret = caretBlock(state, field);
    const isSelected = (block: EmbedLine) =>
      block === caret ||
      state.selection.ranges.some(({ empty, from, to }) => !empty && from <= block.from && block.to <= to);
    const hidden = new Set(blocks);
    const drawnBlocks: Array<Range<Decoration>> = [];
    const drawnPreviews: Array<Range<Decoration>> = [];
    for (const line of lines) {
      const isBlock = hidden.has(line);
      const widget = new EmbedWidget(line.link, isBlock && isSelected(line), hosts);
      if (isBlock)
        drawnBlocks.push(
          blockLine.range(line.from),
          Decoration.replace({ widget }).range(line.from, line.to),
        );
      else drawnPreviews.push(Decoration.widget({ widget, block: true, side: 1 }).range(line.to));
    }
    return {
      blocks: Decoration.set(drawnBlocks),
      previews: Decoration.set(drawnPreviews),
      hidesCaret: caret !== undefined,
    };
  };

  const drawing = StateField.define<Drawn>({
    create: draw,
    update: (drawn, { selection, startState, state }) => {
      const isUnchanged =
        !selection &&
        state.field(field) === startState.field(field) &&
        state.facet(EditorView.editable) === startState.facet(EditorView.editable);
      return isUnchanged ? drawn : draw(state);
    },
    provide: (self) => [
      EditorView.decorations.from(self, ({ blocks }) => blocks),
      EditorView.decorations.from(self, ({ previews }) => previews),
      EditorView.atomicRanges.of((view) => view.state.field(self).blocks),
      selectedLinks.of(({ state }) => caretBlock(state, field)?.link),
      EditorView.editorAttributes.from(self, ({ hidesCaret }): Record<string, string> =>
        hidesCaret ? { "data-caret-hidden": "" } : {},
      ),
    ],
  });

  return { extension: [field, drawing, embedEditing(field), hosts.extension], hosts: hosts.store };
};
