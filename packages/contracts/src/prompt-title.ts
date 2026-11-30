import { condenseLinks } from "./link-text.ts";

const QUOTE_MARKS = /^(?:>\s*)+/;

const titleLineOf = (text: string) => {
  const lines = text.split("\n").map((line) => line.trim());
  const written = lines.find((line) => line !== "" && !line.startsWith(">"));
  return written ?? lines.map((line) => line.replace(QUOTE_MARKS, "")).find((line) => line !== "") ?? "";
};

export const promptTitle = (text: string, imageCount: number) => {
  const line = condenseLinks(titleLineOf(text));
  if (line !== "" || imageCount === 0) return line;
  return imageCount === 1 ? "Image" : "Images";
};
