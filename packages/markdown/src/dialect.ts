import { GFM, parser as commonmark } from "@lezer/markdown";

export const extensions = [GFM];

export const CONTAINERS = new Set(["Document", "Blockquote", "BulletList", "OrderedList", "ListItem"]);

export const parser = commonmark.configure(extensions);
