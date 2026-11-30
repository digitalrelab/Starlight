import type { Hunk } from "@starlight/contracts";

const CHANGE_LINE = /^[ +-]/;

export const isChangeLine = (line: string) => CHANGE_LINE.test(line);

export const marked = (mark: "+" | "-", text: string): Hunk =>
  text === "" ? [] : text.split("\n").map((line) => `${mark}${line}`);

export const hunksOf = (hunks: ReadonlyArray<Hunk>): ReadonlyArray<Hunk> =>
  hunks.map((lines) => lines.filter(isChangeLine)).filter((lines) => lines.length > 0);

export const wholeFile = (mark: "+" | "-", text: string) =>
  hunksOf([marked(mark, text).slice(0, text.endsWith("\n") ? -1 : undefined)]);
