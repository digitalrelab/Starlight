import type { EditorState } from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";
import { inlineCodeOf, isLinkableUrl } from "@starlight/markdown-syntax";

export const codeUrlOf = (state: EditorState, node: SyntaxNode) => {
  const code = inlineCodeOf(node, (from, to) => state.sliceDoc(from, to));
  return isLinkableUrl(code) ? code : undefined;
};
