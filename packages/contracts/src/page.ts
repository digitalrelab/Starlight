import { Schema } from "effect";
import { FileId } from "./ids.ts";
import { type Dimensions, FileToken } from "./media.ts";

export const CHAT_PAGE_WIDTH = 630;

export const PAGE_VIEWPORT: Dimensions = { width: 1280, height: 800 };

const MIN_PAGE_HEIGHT = 40;
const MAX_PAGE_HEIGHT = 2000;

export const fitPageHeight = (height: number) =>
  Math.min(MAX_PAGE_HEIGHT, Math.max(MIN_PAGE_HEIGHT, Math.ceil(height)));

export const PageSource = Schema.Union([
  Schema.TaggedStruct("ChatPage", { token: FileToken }),
  Schema.TaggedStruct("ProjectPage", { token: FileToken }),
  Schema.TaggedStruct("Document", { token: FileToken, html: Schema.String }),
]);
export type PageSource = typeof PageSource.Type;

export const PageFormat = Schema.Literals(["png", "pdf"]);
export type PageFormat = typeof PageFormat.Type;

export const PageRequest = Schema.Struct({ source: PageSource, format: PageFormat });
export type PageRequest = typeof PageRequest.Type;

export class PageExportFailed extends Schema.TaggedError<PageExportFailed>()("PageExportFailed", {
  message: Schema.String,
}) {}

export const StoredPage = Schema.Struct({ file: FileId, height: Schema.Number });
export type StoredPage = typeof StoredPage.Type;

export const PagePart = Schema.TaggedStruct("Page", {
  id: Schema.String,
  title: Schema.String,
  state: Schema.Union([
    Schema.TaggedStruct("Creating", {}),
    Schema.TaggedStruct("Ready", StoredPage.fields),
    Schema.TaggedStruct("Failed", { message: Schema.String }),
  ]),
});
export type PagePart = typeof PagePart.Type;

export const PAGE_THEME = {
  "--background": "light-dark(oklch(98.4% 0.002 278), oklch(22.1% 0.018 280))",
  "--surface": "light-dark(white, oklch(25.6% 0.021 281))",
  "--muted": "light-dark(rgb(0 0 0 / 6%), rgb(255 255 255 / 10%))",
  "--border": "light-dark(rgb(0 0 0 / 12%), rgb(255 255 255 / 10%))",
  "--text": "light-dark(oklch(25% 0.02 278), oklch(87% 0.014 285))",
  "--text-subtle": "light-dark(oklch(50% 0.02 278), oklch(71% 0.016 282))",
  "--accent": "light-dark(oklch(54% 0.19 268), oklch(55% 0.16 270))",
  "--on-accent": "white",
  "--success": "light-dark(oklch(49% 0.103 165), #4cb782)",
  "--warning": "light-dark(oklch(59.3% 0.158 50), #f2c94c)",
  "--danger": "light-dark(oklch(63% 0.21 25), #ff8f87)",
  "--chart-1": "light-dark(#257de0, #338ced)",
  "--chart-2": "light-dark(#f47230, #e76624)",
  "--chart-3": "light-dark(oklch(56.3% 0.148 152), oklch(70.2% 0.174 155))",
  "--chart-4": "light-dark(oklch(59.8% 0.2 290), oklch(73.5% 0.152 295))",
  "--chart-5": "light-dark(oklch(56.7% 0.098 190), oklch(70.7% 0.122 190))",
  "--chart-6": "light-dark(oklch(60.5% 0.2 355), oklch(74.5% 0.176 355))",
  "--radius": "0.75rem",
  "--font-sans": "system-ui, sans-serif",
  "--font-mono": "ui-monospace, monospace",
};

const theme = Object.entries(PAGE_THEME)
  .map(([name, value]) => `${name}: ${value};`)
  .join("\n");

const STYLE = `
:root { color-scheme: light dark; ${theme} }
*, ::before, ::after { box-sizing: border-box; }
body { margin: 0; color: var(--text); font: 14px/1.5 var(--font-sans); }
button, input, select, textarea { font: inherit; }
`;

export const PAGE_HEAD = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>${STYLE}</style>`;
