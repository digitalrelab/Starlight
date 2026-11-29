import type { SyntaxNode } from "@lezer/common";
import { parser } from "#dialect.ts";
import { linkPartsOf } from "#links.ts";
import { destinationOf } from "#text.ts";

const DELIMITERS = /[\\()<>|]/g;

export interface Destination {
  readonly from: number;
  readonly to: number;
  readonly url: string;
}

const isDestination = ({ parent, from }: SyntaxNode) => {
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

export const destinationsIn = (text: string): ReadonlyArray<Destination> => {
  const destinations: Array<Destination> = [];
  parser.parse(text).iterate({
    enter: ({ name, from, to, node }) => {
      if (name === "URL" && isDestination(node))
        destinations.push({ from, to, url: destinationOf(text.slice(from, to)) });
    },
  });
  return destinations;
};

const rawOf = (raw: string, url: string) => {
  const escaped = url.replace(DELIMITERS, "\\$&");
  return raw.startsWith("<") ? `<${escaped}>` : escaped;
};

export const replaceDestinations = (text: string, replacements: ReadonlyArray<Destination>) => {
  let replaced = "";
  let end = 0;
  for (const { from, to, url } of replacements) {
    replaced += text.slice(end, from) + rawOf(text.slice(from, to), url);
    end = to;
  }
  return replaced + text.slice(end);
};
