import { withCountedMentions, withoutLinks } from "./link-text.ts";

export const promptTitle = (text: string, imageCount: number) => {
  const line = withoutLinks(withCountedMentions(text.trim().split("\n", 1)[0] ?? ""));
  if (line !== "" || imageCount === 0) return line;
  return imageCount === 1 ? "Image" : "Images";
};
