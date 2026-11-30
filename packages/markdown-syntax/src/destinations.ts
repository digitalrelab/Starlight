import type { SyntaxNode } from "@lezer/common";
import { parser } from "#dialect.ts";
import { linkPartsOf } from "#links.ts";
import { unescape } from "#text.ts";

const SUFFIX = /(?<=(?:^|[^\\])(?:\\\\)*)\\?[?#].*$/s;

export interface Destination {
  readonly from: number;
  readonly to: number;
  readonly url: string;
}

export const isDestination = ({ parent, from }: SyntaxNode) => {
  switch (parent?.name) {
    case "LinkReference":
      return true;
    case "Link":
    case "Image":
      return linkPartsOf(parent)?.destination?.from === from;
    default:
      return false;
  }
};

const withoutSuffix = (text: string, { from, to }: SyntaxNode): Destination => {
  const inset = text[from] === "<" ? 1 : 0;
  const raw = text.slice(from + inset, to - inset).replace(SUFFIX, "");
  return { from: from + inset, to: from + inset + raw.length, url: unescape(raw) };
};

export const destinationsIn = (text: string): ReadonlyArray<Destination> => {
  const destinations: Array<Destination> = [];
  parser.parse(text).iterate({
    enter: (found) => {
      if (found.name === "URL" && isDestination(found.node))
        destinations.push(withoutSuffix(text, found.node));
    },
  });
  return destinations;
};

export const replaceDestinations = (text: string, replacements: ReadonlyArray<Destination>) => {
  let replaced = "";
  let end = 0;
  for (const { from, to, url } of replacements) {
    replaced += text.slice(end, from) + url;
    end = to;
  }
  return replaced + text.slice(end);
};
