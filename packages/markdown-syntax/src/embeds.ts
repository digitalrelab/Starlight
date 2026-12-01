import type { SyntaxNode } from "@lezer/common";
import { parser } from "#dialect.ts";
import { type References, referencesOf, targetOf } from "#links.ts";

const BLANK_BEFORE = /(?:^|[^\S\n]*\n)[^\S\n]*$/;
const BLANK_AFTER = /^[^\S\n]*(?:\n|$)/;

export const ownLineImages = (paragraph: SyntaxNode, text: string, references: References) =>
  paragraph.getChildren("Image").flatMap((image) => {
    const before = BLANK_BEFORE.exec(text.slice(paragraph.from, image.from));
    const after = BLANK_AFTER.exec(text.slice(image.to, paragraph.to));
    const target = targetOf(image, text, references);
    if (!before || !after || !target) return [];
    return [{ image, target, from: image.from - before[0].length, to: image.to + after[0].length }];
  });

export const embedsIn = (text: string): ReadonlyArray<string> => {
  if (!text.includes("![")) return [];
  const tree = parser.parse(text);
  const references = referencesOf(tree, text);
  const urls: Array<string> = [];
  tree.iterate({
    enter: ({ name, node }) => {
      if (name !== "Paragraph") return true;
      for (const { target } of ownLineImages(node, text, references)) urls.push(target.url);
      return false;
    },
  });
  return urls;
};
