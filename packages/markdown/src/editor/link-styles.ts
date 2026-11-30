import { syntaxTree } from "@codemirror/language";
import type { Range } from "@codemirror/state";
import { Decoration, type EditorView } from "@codemirror/view";
import type { SyntaxNodeRef } from "@lezer/common";
import { linkPartsOf, referenceKey } from "@starlight/markdown-syntax";
import { visibleDecorations } from "./decorations.ts";
import { definitionLabels, isDefined } from "./definitions.ts";

const text = Decoration.mark({ class: "md-link-text" });
const target = Decoration.mark({ class: "md-link-target" });
const literal = Decoration.mark({ class: "md-literal" });

const decorate = (view: EditorView) => {
  const { state } = view;
  const stylesOf = (found: SyntaxNodeRef): ReadonlyArray<Range<Decoration>> => {
    const { name, from, to } = found;
    if (name === "LinkReference") return [target.range(from, to)];
    const parts = name === "Link" || name === "Image" ? linkPartsOf(found.node) : undefined;
    if (!parts) return [];
    return parts.destination ||
      isDefined(state, referenceKey(state.sliceDoc(parts.reference.from, parts.reference.to)))
      ? [text.range(from, parts.to), target.range(parts.to, to)]
      : [literal.range(from, parts.from), literal.range(parts.to, to)];
  };

  const styles: Array<Range<Decoration>> = [];
  const tree = syntaxTree(state);
  for (const { from, to } of view.visibleRanges)
    tree.iterate({ from, to, enter: (found) => void styles.push(...stylesOf(found)) });
  return Decoration.set(styles, true);
};

export const linkStyles = [definitionLabels, visibleDecorations(decorate)];
