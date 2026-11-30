import type { EditorHandle } from "@starlight/editor";
import { blockquote } from "@starlight/markdown-syntax";
import { belowLine } from "./below-line.ts";

export const spacedQuote = (markdown: string) => `${blockquote(markdown)}\n\n`;

export const insertQuote = (editor: EditorHandle, markdown: string) =>
  editor.insertLater(Promise.resolve(spacedQuote(markdown)), belowLine);
