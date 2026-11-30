import { GFM, parser as commonmark } from "@lezer/markdown";
import { DotlessUrls } from "#dotless-urls.ts";

export const extensions = [GFM, DotlessUrls];

export const CONTAINERS = new Set(["Document", "Blockquote", "BulletList", "OrderedList", "ListItem"]);

export const parser = commonmark.configure(extensions);
