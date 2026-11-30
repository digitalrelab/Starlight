import type { MarkdownConfig } from "@lezer/markdown";

const PARTIAL_ADDRESS = /[\p{L}\p{M}\w-]|[^\s:/?#]*\.[\p{L}\w-]|[^\s/?#]*@|:?[$%{]|:[<[]|:\d*[a-z]/u;
const DOTLESS_URL = new RegExp(
  String.raw`(?<![a-z\d])https?://[a-z\d][\w-]*(?<!-)(?!${PARTIAL_ADDRESS.source})(?::\d+)?(?:[/?#][^\s<]*)?`,
  "iuy",
);
const BALANCED_BRACKETS = /^(?:[^[\]]|\[[^\]]*\])*/;
const TRAILING_PUNCTUATION = /[?!.,:*_~'"]/;

const trimmedLength = (url: string) => {
  let unopened = url.split(")").length - url.split("(").length;
  for (let length = url.length; ; length--) {
    const last = url.charAt(length - 1);
    if (last === ")" && unopened > 0) unopened--;
    else if (!TRAILING_PUNCTUATION.test(last)) return length;
  }
};

export const dotlessUrls: MarkdownConfig = {
  parseInline: [
    {
      name: "DotlessUrl",
      parse: (context, _next, from) => {
        DOTLESS_URL.lastIndex = from - context.offset;
        const found = DOTLESS_URL.exec(context.text)?.[0];
        if (found === undefined) return -1;
        const url = context.hasOpenLink ? (BALANCED_BRACKETS.exec(found)?.[0] ?? found) : found;
        return context.addElement(context.elt("URL", from, from + trimmedLength(url)));
      },
    },
  ],
};
