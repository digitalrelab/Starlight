import { GFM, parser as commonmark } from "@lezer/markdown";
import { webUrls } from "#web-urls.ts";

export const extensions = [GFM, webUrls];

export const CONTAINERS = new Set(["Document", "Blockquote", "BulletList", "OrderedList", "ListItem"]);

export const parser = commonmark.configure(extensions);
