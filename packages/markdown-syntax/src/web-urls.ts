import type { MarkdownConfig } from "@lezer/markdown";

const PARTIAL_ADDRESS =
  /\.?[\p{sc=Latin}\p{M}\w-]|(?:\.?[\p{L}\p{M}\w*<>-])*\.[\p{L}\w-]|[^\s/?#]*@|[.:]?[$%{]|[.:][<[]|:\d*[a-z]/u;
const WEB_URL = String.raw`https?://[a-z\d][\w-]*(?:\.[\w-]+)*(?<!-)(?!${PARTIAL_ADDRESS.source})(?::\d+)?(?:[/?#][^\s<]*)?`;
const UNLINKED_ADDRESS = String.raw`https?://(?:[\w.:@-]*[a-z\d])?`;
const WEB_ADDRESS = new RegExp(String.raw`(?<![a-z\d])(?:(${WEB_URL})|${UNLINKED_ADDRESS})`, "iuy");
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
        WEB_ADDRESS.lastIndex = from - context.offset;
        const match = WEB_ADDRESS.exec(context.text);
        if (!match) return -1;
        const [address, found] = match;
        if (found === undefined) return from + address.length;
        const url = context.hasOpenLink ? (BALANCED_BRACKETS.exec(found)?.[0] ?? found) : found;
        return context.addElement(context.elt("URL", from, from + trimmedLength(url)));
      },
    },
  ],
};
