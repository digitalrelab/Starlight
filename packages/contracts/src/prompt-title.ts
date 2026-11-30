import { condenseLinks } from "./link-text.ts";

export const promptTitle = (text: string, imageCount: number) => {
  const line = condenseLinks(text.trim().split("\n", 1)[0] ?? "");
  if (line !== "" || imageCount === 0) return line;
  return imageCount === 1 ? "Image" : "Images";
};
