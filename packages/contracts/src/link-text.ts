import { groupMentions } from "./mention-groups.ts";
import { linkTargetOf } from "./reference.ts";

interface Link {
  readonly from: number;
  readonly to: number;
  readonly url: string;
  readonly label: string;
}

interface Replacement extends Pick<Link, "from" | "to"> {
  readonly text: string;
}

const linksIn = (text: string): ReadonlyArray<Link> => {
  const marks = /\\.|[[\]\\]/g;
  const urlEnds = /[)\s]/g;
  const links: Array<Link> = [];
  let labelStart = 0;
  let urlEnd = 0;
  for (let found = marks.exec(text); found; found = marks.exec(text)) {
    const [mark] = found;
    if (mark === "[" || (mark === "\\[" && labelStart === 0)) {
      labelStart = marks.lastIndex;
      continue;
    }
    if (mark.length > 1) continue;
    const start = labelStart;
    labelStart = 0;
    if (start === 0 || !text.startsWith("](", found.index)) continue;
    const urlStart = found.index + 2;
    if (urlEnd < urlStart) {
      urlEnds.lastIndex = urlStart;
      urlEnd = urlEnds.exec(text)?.index ?? text.length;
    }
    if (text[urlEnd] !== ")") continue;
    const label = text.slice(start, found.index).replace(/\\(.)/g, "$1");
    links.push({ from: start - 1, to: urlEnd + 1, url: text.slice(urlStart, urlEnd), label });
    marks.lastIndex = urlEnd + 1;
  }
  return links;
};

const replaced = (text: string, replacements: ReadonlyArray<Replacement>) => {
  let result = "";
  let copiedTo = 0;
  for (const replacement of replacements) {
    result += text.slice(copiedTo, replacement.from) + replacement.text;
    copiedTo = replacement.to;
  }
  return result + text.slice(copiedTo);
};

export const withoutLinks = (text: string) =>
  replaced(
    text,
    linksIn(text).map(({ from, to, label }) => ({ from, to, text: label })),
  );

export const withCountedMentions = (text: string) => {
  const mentions = linksIn(text).filter(({ url }) => linkTargetOf(url) !== undefined);
  const groups = groupMentions(mentions, (from, to) => text.slice(from, to));
  return replaced(
    text,
    groups
      .filter(({ links }) => links.length > 1)
      .map(({ from, to, links }) => ({ from, to, text: `${links.length} items` })),
  );
};
