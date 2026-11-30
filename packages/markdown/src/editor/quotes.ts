import type { EditorHandle, Placement } from "@starlight/editor";
import { blockquote } from "@starlight/markdown-syntax";
import { belowLine } from "./embeds/lines.ts";

const belowLineThenReply: Placement = (state, at, text) => belowLine(state, at, `${text}\n\n`);

export const insertQuote = (editor: EditorHandle, markdown: string) =>
  editor.insertLater(Promise.resolve(blockquote(markdown)), belowLineThenReply);
