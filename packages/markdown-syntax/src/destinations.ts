import { parser } from "#dialect.ts";
import { destinationOf } from "#text.ts";

const OWNERS = new Set(["Link", "Image", "LinkReference"]);
const DELIMITERS = /[\\()<>]/g;

export interface Destination {
  readonly from: number;
  readonly to: number;
  readonly url: string;
}

export const destinationsIn = (text: string): ReadonlyArray<Destination> => {
  const destinations: Array<Destination> = [];
  parser.parse(text).iterate({
    enter: ({ name, from, to, node }) => {
      if (name === "URL" && OWNERS.has(node.parent?.name ?? ""))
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
