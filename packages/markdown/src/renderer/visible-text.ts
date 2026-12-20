import type { SyntaxNode } from "@lezer/common";
import {
  autolinkTextOf,
  CONTAINERS,
  decodeEntity,
  inlineCodeOf,
  linkPartsOf,
  ownLineImages,
  parser,
  referencesOf,
  targetOf,
} from "@starlight/markdown-syntax";

export const HIDDEN = new Set([
  "CodeInfo",
  "CodeMark",
  "Comment",
  "CommentBlock",
  "EmphasisMark",
  "HeaderMark",
  "LinkMark",
  "LinkReference",
  "LinkTitle",
  "ListMark",
  "ProcessingInstruction",
  "ProcessingInstructionBlock",
  "QuoteMark",
  "StrikethroughMark",
  "TableDelimiter",
  "TaskMarker",
]);

const LINE_BREAK = /\n/g;

const countLineBreaks = (text: string) => text.match(LINE_BREAK)?.length ?? 0;

export const codeOf = (node: SyntaxNode, text: string) => {
  let code = "";
  let previous: SyntaxNode | undefined;
  for (const piece of node.getChildren("CodeText")) {
    if (previous) code += "\n".repeat(countLineBreaks(text.slice(previous.to, piece.from)));
    code += text.slice(piece.from, piece.to);
    previous = piece;
  }
  return code.replace(/\n+$/, "");
};

export const inlineParts = <T>(
  node: SyntaxNode,
  text: string,
  from: number,
  to: number,
  render: (node: SyntaxNode) => T,
  replacements?: ReadonlyMap<number, { readonly to: number; readonly content: T }>,
) => {
  const parts: Array<T | string> = [];
  let position = from;
  for (let child = node.firstChild; child; child = child.nextSibling) {
    if (child.to <= position || child.from >= to) continue;
    if (child.from > position) parts.push(text.slice(position, child.from));
    const replacement = replacements?.get(child.from);
    parts.push(replacement ? replacement.content : render(child));
    position = replacement?.to ?? child.to;
  }
  if (to > position) parts.push(text.slice(position, to));
  return parts;
};

export const visibleText = (text: string, isEmbed?: (url: string) => boolean) => {
  const tree = parser.parse(text);
  const references = referencesOf(tree, text);
  const hasEmbeds = isEmbed && text.includes("![");
  const read = (from: number, to: number) => text.slice(from, to);
  const content = (node: SyntaxNode, from = node.from, to = node.to): string => {
    if (!node.firstChild) return read(from, to);
    if (!hasEmbeds || node.name !== "Paragraph") return inlineParts(node, text, from, to, render).join("");
    const embeds = new Map<number, { to: number; content: string }>();
    for (const { image, target } of ownLineImages(node, text, references))
      if (isEmbed(target.url)) embeds.set(image.from, { to: image.to, content: "\n" });
    return inlineParts(node, text, from, to, render, embeds).join("");
  };
  const render = (node: SyntaxNode): string => {
    const { name, from, to } = node;
    if (HIDDEN.has(name)) return "";
    if (CONTAINERS.has(name) || name === "Table" || name === "TableHeader" || name === "TableRow") {
      const blocks: Array<string> = [];
      for (let child = node.firstChild; child; child = child.nextSibling) blocks.push(render(child));
      return blocks.join("\n");
    }
    switch (name) {
      case "FencedCode":
      case "CodeBlock":
        return codeOf(node, text);
      case "InlineCode":
        return inlineCodeOf(node, read);
      case "Autolink":
        return autolinkTextOf(node, text);
      case "Link":
      case "Image": {
        const target = targetOf(node, text, references);
        if (target) return content(node, target.from, target.to) || target.url;
        const parts = linkPartsOf(node);
        return parts
          ? read(from, parts.from) + content(node, parts.from, parts.to) + read(parts.to, to)
          : read(from, to);
      }
      case "Escape":
        return read(from + 1, to);
      case "Entity":
        return decodeEntity(read(from, to));
      case "HorizontalRule":
        return "";
      case "HardBreak":
        return "\n";
      default:
        return content(node);
    }
  };
  return render(tree.topNode);
};
