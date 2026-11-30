import type { MarkdownConfig } from "@lezer/markdown";

const DOTLESS_URL =
  /(?<![a-z\d])https?:\/\/[a-z\d][\w-]*(?![\w-]|\.[\w-]|[^\s/?#<]*@)(?::\d+)?(?:[/?#][^\s<]*)?/iy;
const BALANCED_BRACKETS = /^(?:[^[\]]|\[[^\]]*\])*/;
const TRAILING_PUNCTUATION = /[?!.,:*_~'"]$/;

const closesUnopened = (url: string) => url.endsWith(")") && url.split(")").length > url.split("(").length;

const withoutTrailing = (url: string) => {
  let trimmed = url;
  while (TRAILING_PUNCTUATION.test(trimmed) || closesUnopened(trimmed)) trimmed = trimmed.slice(0, -1);
  return trimmed;
};

export const DotlessUrls: MarkdownConfig = {
  parseInline: [
    {
      name: "DotlessUrl",
      after: "Autolink",
      parse: (context, _next, from) => {
        DOTLESS_URL.lastIndex = from - context.offset;
        const found = DOTLESS_URL.exec(context.text)?.[0];
        if (found === undefined) return -1;
        const url = context.hasOpenLink ? (BALANCED_BRACKETS.exec(found)?.[0] ?? found) : found;
        return context.addElement(context.elt("URL", from, from + withoutTrailing(url).length));
      },
    },
  ],
};
