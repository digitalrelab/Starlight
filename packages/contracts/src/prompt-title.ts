import { condenseLinks } from "./link-text.ts";

const OPENING_QUOTE = /^(?:\s*>.*)+/;
const QUOTED_TEXT = /[^\s>].*/;
const FIRST_LINE = /\S.*/;

export const withoutOpeningQuote = (text: string) => text.replace(OPENING_QUOTE, "");

export const promptTitle = (text: string, imageCount: number) => {
  const [found = ""] =
    FIRST_LINE.exec(withoutOpeningQuote(text)) ?? QUOTED_TEXT.exec(text) ?? FIRST_LINE.exec(text) ?? [];
  const line = condenseLinks(found.trim());
  if (line !== "" || imageCount === 0) return line;
  return imageCount === 1 ? "Image" : "Images";
};
