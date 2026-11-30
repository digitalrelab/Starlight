import type { Hunk } from "@starlight/contracts";

const CHANGE_LINE = /^[ +-]/;
const HUNK_HEADER = /^@@.*\n/m;

export const marked = (mark: "+" | "-", text: string): Hunk =>
  text === "" ? [] : text.split("\n").map((line) => `${mark}${line}`);

export const hunksOf = (hunks: ReadonlyArray<Hunk>): ReadonlyArray<Hunk> =>
  hunks.map((lines) => lines.filter((line) => CHANGE_LINE.test(line))).filter((lines) => lines.length > 0);

export const patchHunks = (patch: string) =>
  hunksOf(
    patch
      .split(HUNK_HEADER)
      .slice(1)
      .map((lines) => lines.split("\n")),
  );

export const wholeFile = (mark: "+" | "-", text: string) =>
  hunksOf([marked(mark, text).slice(0, text.endsWith("\n") ? -1 : undefined)]);
