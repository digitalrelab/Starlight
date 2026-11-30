import type { SyntaxNode } from "@lezer/common";

const LINE_BREAK = /\n/g;

export const inlineCodeOf = (node: SyntaxNode, read: (from: number, to: number) => string) => {
  const [open, close] = node.getChildren("CodeMark");
  const code = read(open?.to ?? node.from, close?.from ?? node.to).replace(LINE_BREAK, " ");
  return code.startsWith(" ") && code.endsWith(" ") && code.trim() !== "" ? code.slice(1, -1) : code;
};
