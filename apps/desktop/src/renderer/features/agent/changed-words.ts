import type { Hunk } from "@starlight/client";
import { diffArrays } from "diff";

const MAX_EDITS = 500;
const LETTER_OR_NUMBER = /[\p{L}\p{N}]/u;

const segmenter = new Intl.Segmenter(undefined, { granularity: "word" });

export interface Span {
  readonly text: string;
  readonly changed: boolean;
}

interface Line {
  readonly mark: string;
  readonly text: string;
}

interface Word {
  readonly line: Line;
  readonly start: number;
  readonly text: string;
}

const blocksIn = (lines: ReadonlyArray<Line>) => {
  const blocks: Array<Array<Line>> = [];
  let block: Array<Line> | undefined;
  for (const line of lines) {
    if (line.mark === " ") {
      block = undefined;
    } else if (block) {
      block.push(line);
    } else {
      block = [line];
      blocks.push(block);
    }
  }
  return blocks;
};

const wordsIn = (lines: ReadonlyArray<Line>) =>
  lines.flatMap((line) =>
    Array.from(segmenter.segment(line.text), ({ index, segment }): Word => ({
      line,
      start: index,
      text: segment,
    })).filter(({ text }) => text.trim() !== ""),
  );

const changedWordsIn = (block: ReadonlyArray<Line>) => {
  const removed = block.filter(({ mark }) => mark === "-");
  const added = block.filter(({ mark }) => mark === "+");
  if (removed.length === 0 || added.length === 0) return [];
  const before = wordsIn(removed);
  const after = wordsIn(added);
  const editsKeepingHalf = Math.max(before.length, after.length);
  const changes = diffArrays(before, after, {
    comparator: (left, right) => left.text === right.text,
    maxEditLength: Math.min(editsKeepingHalf, MAX_EDITS),
  });
  return (changes ?? []).flatMap((change) => (change.added || change.removed ? change.value : []));
};

const spansOf = (text: string, changedWords: ReadonlyArray<Word>): ReadonlyArray<Span> => {
  const ranges: Array<{ readonly start: number; end: number }> = [];
  for (const word of changedWords) {
    const end = word.start + word.text.length;
    const last = ranges.at(-1);
    if (last && !LETTER_OR_NUMBER.test(text.slice(last.end, word.start))) last.end = end;
    else ranges.push({ start: word.start, end });
  }
  const spans = ranges.flatMap(({ start, end }, index) => [
    { text: text.slice(ranges[index - 1]?.end ?? 0, start), changed: false },
    { text: text.slice(start, end), changed: true },
  ]);
  spans.push({ text: text.slice(ranges.at(-1)?.end ?? 0), changed: false });
  return spans.some((span) => !span.changed && LETTER_OR_NUMBER.test(span.text))
    ? spans
    : [{ text, changed: false }];
};

export const withChangedWords = (hunk: Hunk) => {
  const lines = hunk.map((line): Line => ({ mark: line.charAt(0), text: line.slice(1) }));
  const changedWords = Map.groupBy(blocksIn(lines).flatMap(changedWordsIn), ({ line }) => line);
  return lines.map((line) => ({ mark: line.mark, spans: spansOf(line.text, changedWords.get(line) ?? []) }));
};
