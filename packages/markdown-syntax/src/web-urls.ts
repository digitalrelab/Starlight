import type { MarkdownConfig } from "@lezer/markdown";

const START = String.raw`(?:https?://|(?=www\.[\w-]+\.[\w-]))`;
const USER_INFO = String.raw`(?<=//)[^\s/?#]*@`;
const HOST = String.raw`[a-z\d][\w-]*(?:\.[\w-]+)*(?<!-)`;
const UNMATCHED_AUTHORITY = String.raw`\.?[\p{sc=Latin}\p{M}\w-]|(?:\.?[\p{L}\p{M}\w*<>-])*?\.[\p{L}\w-]|\.?[$%{]|:\d*[a-z$%{]|[.:][<[]`;
const PORT_AND_PATH = String.raw`(?::\d+)?(?:[/?#][^\s<]*)?`;
const UNLINKED_AUTHORITY = String.raw`(?:[\w.:@-]*[a-z\d])?`;
const WEB_URL = new RegExp(
  String.raw`(?<![a-z\d])${START}(?:((?!${USER_INFO})${HOST}(?!${UNMATCHED_AUTHORITY})${PORT_AND_PATH})|${UNLINKED_AUTHORITY})`,
  "iuy",
);
const BALANCED_BRACKETS = /^(?:[^[\]]|\[[^\]]*\])*/;
const TRAILING_PUNCTUATION = /[?!.,:*_~'"]/;
const ENTITY = /^&(?:#\d+|#x[a-f\d]+|\w+);$/i;

const trimmedLength = (url: string) => {
  let unopened = url.split(")").length - url.split("(").length;
  let length = url.length;
  for (;;) {
    const last = url.charAt(length - 1);
    const start = last === ";" ? url.lastIndexOf("&", length - 1) : length - 1;
    if (last === ")" && unopened > 0) unopened--;
    else if (!TRAILING_PUNCTUATION.test(last) && !ENTITY.test(url.slice(start, length))) return length;
    length = start;
  }
};

export const webUrls: MarkdownConfig = {
  parseInline: [
    {
      name: "WebUrl",
      before: "Autolink",
      parse: (context, _next, from) => {
        WEB_URL.lastIndex = from - context.offset;
        const match = WEB_URL.exec(context.text);
        if (!match) return -1;
        const [found, linked] = match;
        if (linked === undefined) return from + found.length;
        const balanced = BALANCED_BRACKETS.exec(found)?.[0] ?? found;
        const url = balanced !== found && context.hasOpenLink ? balanced : found;
        return context.addElement(context.elt("URL", from, from + trimmedLength(url)));
      },
    },
  ],
};
