import { syntaxTree } from "@codemirror/language";
import type { Range } from "@codemirror/state";
import { Decoration, type EditorView } from "@codemirror/view";
import type { SyntaxNodeRef } from "@lezer/common";
import { linkPartsOf } from "@starlight/markdown-syntax";
import { visibleDecorations } from "./decorations.ts";

const target = Decoration.mark({ class: "md-link-target" });

const targetStart = (found: SyntaxNodeRef) => {
  switch (found.name) {
    case "Link":
    case "Image":
      return linkPartsOf(found.node)?.to;
    case "LinkReference":
      return found.from;
    default:
      return undefined;
  }
};

const decorate = (view: EditorView) => {
  const targets: Array<Range<Decoration>> = [];
  const tree = syntaxTree(view.state);
  for (const { from, to } of view.visibleRanges) {
    tree.iterate({
      from,
      to,
      enter: (found) => {
        const start = targetStart(found);
        if (start !== undefined) targets.push(target.range(start, found.to));
      },
    });
  }
  return Decoration.set(targets, true);
};

export const linkTargets = visibleDecorations(decorate);
