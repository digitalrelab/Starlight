import { condenseLinks } from "./link-text.ts";

const UNQUOTED_LINE = /^[^\S\r\n]*[^\s>].*/m;
const QUOTED_TEXT = /[^\s>].*/;
const ANY_TEXT = /\S.*/;

export const promptTitle = (text: string, imageCount: number) => {
  const [found = ""] = UNQUOTED_LINE.exec(text) ?? QUOTED_TEXT.exec(text) ?? ANY_TEXT.exec(text) ?? [];
  const line = condenseLinks(found.trim());
  if (line !== "" || imageCount === 0) return line;
  return imageCount === 1 ? "Image" : "Images";
};
