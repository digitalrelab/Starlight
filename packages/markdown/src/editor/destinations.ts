import { syntaxTree } from "@codemirror/language";
import { RangeSetBuilder } from "@codemirror/state";
import { Decoration, type EditorView } from "@codemirror/view";
import type { SyntaxNodeRef } from "@lezer/common";
import { isDestination } from "@starlight/markdown-syntax";
import { visibleDecorations } from "./decorations.ts";

const destination = Decoration.mark({ class: "md-destination" });

const isDimmed = ({ name, node }: SyntaxNodeRef) =>
  name === "LinkTitle" || (name === "URL" && isDestination(node));

const decorate = (view: EditorView) => {
  const builder = new RangeSetBuilder<Decoration>();
  const tree = syntaxTree(view.state);
  for (const { from, to } of view.visibleRanges) {
    tree.iterate({
      from,
      to,
      enter: (found) => {
        if (!isDimmed(found)) return;
        const start = Math.max(found.from, from);
        const end = Math.min(found.to, to);
        if (start < end) builder.add(start, end, destination);
      },
    });
  }
  return builder.finish();
};

export const destinations = visibleDecorations(decorate);
