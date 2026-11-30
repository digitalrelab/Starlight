import type { SyntaxNode } from "@lezer/common";

export const inlineCodeOf = (node: SyntaxNode, read: (from: number, to: number) => string) => {
  const [open, close] = node.getChildren("CodeMark");
  const code = read(open?.to ?? node.from, close?.from ?? node.to).replaceAll("\n", " ");
  return code.startsWith(" ") && code.endsWith(" ") && code.trim() !== "" ? code.slice(1, -1) : code;
};
