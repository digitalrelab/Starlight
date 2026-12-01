export { embedsIn } from "./renderer/embeds.ts";
export * from "./renderer/markdown.tsx";
export { markdownIn, rangeWithin } from "./renderer/selected.ts";
export {
  type FoundLink,
  linksIn,
  markdownLink,
  openLinkAsText,
  replaceRanges,
  safeUrl,
} from "@starlight/markdown-syntax";
