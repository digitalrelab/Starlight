import type { SyntaxNode, Tree } from "@lezer/common";
import { CONTAINERS } from "#dialect.ts";
import { destinationOf, referenceKey } from "#text.ts";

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

export const targetOf = (node: SyntaxNode, text: string, references: References): Target | undefined => {
  const [open, close] = node.getChildren("LinkMark");
  if (!open || !close) return undefined;
  const url = node.getChild("URL");
  if (url) return { url: destinationOf(text.slice(url.from, url.to)), from: open.to, to: close.from };
  const label = node.getChild("LinkLabel");
  const name =
    label && label.to - label.from > 2
      ? text.slice(label.from + 1, label.to - 1)
      : text.slice(open.to, close.from);
  const resolved = references.get(referenceKey(name));
  return resolved === undefined ? undefined : { url: resolved, from: open.to, to: close.from };
};

export const autolinkTextOf = (node: SyntaxNode, text: string) => {
  const url = node.getChild("URL");
  return url ? text.slice(url.from, url.to) : text.slice(node.from + 1, node.to - 1);
};
