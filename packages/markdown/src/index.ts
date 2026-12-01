export * from "./renderer/markdown.tsx";
export { firstLineIn, lastLineIn, markdownIn, rangeWithin } from "./renderer/selected.ts";
export {
  embedsIn,
  type FoundLink,
  linksIn,
  markdownLink,
  openLinkAsText,
  replaceRanges,
  safeUrl,
} from "@starlight/markdown-syntax";
