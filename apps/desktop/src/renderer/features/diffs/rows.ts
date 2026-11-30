import type { Hunk } from "@starlight/client";
import type { Block, Line } from "./changed-words.ts";

export interface DiffHunk {
  readonly start: { readonly before: number; readonly after: number } | null;
  readonly lines: Hunk;
}

export interface DiffRow {
  readonly line: Line;
  readonly block: Block | null;
  readonly number: number | null;
  readonly startsHunk: boolean;
}

export const rowsOf = (hunks: ReadonlyArray<DiffHunk>): ReadonlyArray<DiffRow> => {
  const rows: Array<DiffRow> = [];
  for (const { start, lines } of hunks) {
    let before = start?.before ?? 0;
    let after = start?.after ?? 0;
    let block: Array<Line> | null = null;
    for (const [index, marked] of lines.entries()) {
      const line = { mark: marked.charAt(0), text: marked.slice(1) };
      if (line.mark === " ") block = null;
      else (block ??= []).push(line);
      const number = line.mark === "-" ? before : after;
      rows.push({
        line,
        block,
        number: start && number,
        startsHunk: index === 0 && rows.length > 0,
      });
      if (line.mark !== "+") before += 1;
      if (line.mark !== "-") after += 1;
    }
  }
  return rows;
};
