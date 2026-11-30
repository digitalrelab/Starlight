import { syntaxTree } from "@codemirror/language";
import type { EditorState, Range } from "@codemirror/state";
import { Decoration, type EditorView } from "@codemirror/view";
import type { SyntaxNodeRef } from "@lezer/common";
import { linkPartsOf, referenceKey } from "@starlight/markdown-syntax";
import { visibleDecorations } from "./decorations.ts";
import { candidateLabels, isDefined } from "./definitions.ts";

const text = Decoration.mark({ class: "md-link-text" });
const target = Decoration.mark({ class: "md-link-target" });
const literal = Decoration.mark({ class: "md-literal" });

const bracketStyles = (state: EditorState, { from, to, node }: SyntaxNodeRef) => {
  const parts = linkPartsOf(node);
  if (!parts) return [];
  const { destination, reference } = parts;
  return destination || isDefined(state, referenceKey(state.sliceDoc(reference.from, reference.to)))
    ? [text.range(from, parts.to), target.range(parts.to, to)]
    : [literal.range(from, parts.from), literal.range(parts.to, to)];
};

const decorate = (view: EditorView) => {
  const { state } = view;
  const styles: Array<Range<Decoration>> = [];
  const enter = (found: SyntaxNodeRef) => {
    switch (found.name) {
      case "Link":
      case "Image":
        styles.push(...bracketStyles(state, found));
        break;
      case "Autolink":
        styles.push(text.range(found.from, found.to));
        break;
      case "LinkReference":
        styles.push(target.range(found.from, found.to));
    }
  };
  for (const { from, to } of view.visibleRanges) syntaxTree(state).iterate({ from, to, enter });
  return Decoration.set(styles, true);
};

export const linkStyles = [candidateLabels, visibleDecorations(decorate)];
