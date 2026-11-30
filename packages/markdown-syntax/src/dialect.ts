import { GFM, parser as commonmark } from "@lezer/markdown";
import { dotlessUrls } from "#dotless-urls.ts";

export const extensions = [GFM, dotlessUrls];

export const CONTAINERS = new Set(["Document", "Blockquote", "BulletList", "OrderedList", "ListItem"]);

export const parser = commonmark.configure(extensions);
