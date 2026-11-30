import { groupMentions } from "./mention-groups.ts";
import { linkTargetOf } from "./reference.ts";

interface Link {
  readonly from: number;
  readonly to: number;
  readonly url: string;
  readonly label: string;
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

const replaceEach = <Found extends Pick<Link, "from" | "to">>(
  text: string,
  found: ReadonlyArray<Found>,
  replacementFor: (found: Found) => string,
) => {
  let result = "";
  let copiedTo = 0;
  for (const each of found) {
    result += text.slice(copiedTo, each.from) + replacementFor(each);
    copiedTo = each.to;
  }
  return result + text.slice(copiedTo);
};

export const withoutLinks = (text: string) => replaceEach(text, linksIn(text), ({ label }) => label);

export const condenseLinks = (text: string) => {
  const mentions = linksIn(text).filter(
    ({ from, url }) => text[from - 1] !== "!" && linkTargetOf(url) !== undefined,
  );
  const groups = groupMentions(mentions, (from, to) => text.slice(from, to)).filter(
    ({ links }) => links.length > 1,
  );
  return withoutLinks(replaceEach(text, groups, ({ links }) => `${links.length} items`));
};
