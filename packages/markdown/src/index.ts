export { visibleText } from "./renderer/visible-text.ts";
export * from "./renderer/markdown.tsx";
export { firstLineIn, lastLineIn, markdownIn, matchRangesIn, rangeWithin } from "./renderer/selected.ts";
export {
  embedsIn,
  type FoundLink,
  linksIn,
  markdownLink,
  openLinkAsText,
  replaceRanges,
  safeUrl,
} from "@starlight/markdown-syntax";
