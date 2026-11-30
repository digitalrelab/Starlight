import type { FileDiff, NumberedHunk } from "@starlight/contracts";
import { isChangeLine, wholeFile } from "#adapters/hunks.ts";

const MAX_PATCH_LENGTH = 1024 * 1024;
const MAX_LINES = 10_000;
const MAX_LINE_LENGTH = 10_000;
const HUNK = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/;

const withinLimits = (hunks: ReadonlyArray<NumberedHunk>): FileDiff => {
  const count = hunks.reduce((total, { lines }) => total + lines.length, 0);
  const fits =
    count <= MAX_LINES && hunks.every(({ lines }) => lines.every((line) => line.length <= MAX_LINE_LENGTH));
  return fits ? hunks : null;
};

export const parsePatch = (patch: string): FileDiff => {
  if (patch.length > MAX_PATCH_LENGTH) return null;
  const hunks: Array<NumberedHunk> = [];
  let lines: Array<string> | null = null;
  for (const line of patch.split("\n")) {
    const [header, before, after] = HUNK.exec(line) ?? [];
    if (header !== undefined) {
      lines = [];
      hunks.push({ start: { before: Number(before), after: Number(after) }, lines });
    } else if (line.startsWith("diff ")) {
      lines = null;
    } else if (lines === null) {
      if (line.startsWith("Binary files ")) return null;
    } else if (isChangeLine(line)) {
      lines.push(line);
    }
  }
  return withinLimits(hunks);
};

export const newFileDiff = (content: Uint8Array) =>
  withinLimits(
    wholeFile("+", new TextDecoder().decode(content)).map((lines) => ({
      start: { before: 0, after: 1 },
      lines,
    })),
  );
