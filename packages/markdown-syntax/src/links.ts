import type { SyntaxNode, Tree } from "@lezer/common";
import { CONTAINERS, parser } from "#dialect.ts";
import { destinationOf, referenceKey, safeUrl } from "#text.ts";

const WHITESPACE = /\s/;

export type References = ReadonlyMap<string, string>;

export const referencesOf = (tree: Tree, text: string): References => {
  const references = new Map<string, string>();
  tree.iterate({
    enter: (node) => {
      if (node.name !== "LinkReference") return CONTAINERS.has(node.name);
      const label = node.node.getChild("LinkLabel");
      const url = node.node.getChild("URL");
      if (label && url) {
        const key = referenceKey(text.slice(label.from + 1, label.to - 1));
        if (!references.has(key)) references.set(key, destinationOf(text.slice(url.from, url.to)));
      }
      return false;
    },
  });
  return references;
};

export interface Target {
  readonly url: string;
  readonly from: number;
  readonly to: number;
}

export const linkPartsOf = (node: SyntaxNode) => {
  const [open, close] = node.getChildren("LinkMark");
  if (!open || !close) return undefined;
  const destination = node.getChildren("URL").find(({ from }) => from >= close.to);
  const label = node.getChild("LinkLabel");
  const reference =
    label && label.to - label.from > 2
      ? { from: label.from + 1, to: label.to - 1 }
      : { from: open.to, to: close.from };
  return { from: open.to, to: close.from, destination, reference };
};

export const targetOf = (node: SyntaxNode, text: string, references: References): Target | undefined => {
  const parts = linkPartsOf(node);
  if (!parts) return undefined;
  const { from, to, destination, reference } = parts;
  if (destination) return { url: destinationOf(text.slice(destination.from, destination.to)), from, to };
  const resolved = references.get(referenceKey(text.slice(reference.from, reference.to)));
  return resolved === undefined ? undefined : { url: resolved, from, to };
};

export interface FoundLink {
  readonly from: number;
  readonly to: number;
  readonly url: string;
  readonly label: string;
  readonly isImage: boolean;
}

export const linksIn = (text: string): ReadonlyArray<FoundLink> => {
  const tree = parser.parse(text);
  const references = referencesOf(tree, text);
  const links: Array<FoundLink> = [];
  tree.iterate({
    enter: ({ name, from, to, node }) => {
      if (name !== "Link" && name !== "Image") return true;
      const target = targetOf(node, text, references);
      if (!target) return true;
      const label = text.slice(target.from, target.to);
      links.push({ from, to, url: target.url, label, isImage: name === "Image" });
      return false;
    },
  });
  return links;
};

export const autolinkTextOf = (node: SyntaxNode, text: string) => {
  const url = node.getChild("URL");
  return url ? text.slice(url.from, url.to) : text.slice(node.from + 1, node.to - 1);
};

export const isLinkableUrl = (text: string) => {
  if (!safeUrl(text) || WHITESPACE.test(text)) return false;
  const [first] = parser.parseInline(text, 0);
  return first?.from === 0 && first.to === text.length;
};
