import type { Hunk } from "@starlight/client";
import { diffArrays } from "diff";

const MAX_EDITS = 200;
const LETTER_OR_NUMBER = /[\p{L}\p{N}]/u;

const segmenter = new Intl.Segmenter(undefined, { granularity: "word" });

interface Span {
  readonly text: string;
  readonly changed: boolean;
}

export interface HighlightedLine {
  readonly mark: string;
  readonly spans: ReadonlyArray<Span>;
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
  const blocks: Array<Array<Line>> = [[]];
  for (const line of lines) {
    if (line.mark === " ") blocks.push([]);
    else blocks.at(-1)?.push(line);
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
  const spans: Array<{ text: string; readonly changed: boolean }> = [];
  let end = 0;
  for (const word of changedWords) {
    const unchanged = text.slice(end, word.start);
    const highlight = spans.at(-1);
    if (highlight && !LETTER_OR_NUMBER.test(unchanged)) highlight.text += unchanged + word.text;
    else spans.push({ text: unchanged, changed: false }, { text: word.text, changed: true });
    end = word.start + word.text.length;
  }
  spans.push({ text: text.slice(end), changed: false });
  return spans.some((span) => !span.changed && LETTER_OR_NUMBER.test(span.text))
    ? spans
    : [{ text, changed: false }];
};

export const withChangedWords = (hunk: Hunk): ReadonlyArray<HighlightedLine> => {
  const lines = hunk.map((line): Line => ({ mark: line.charAt(0), text: line.slice(1) }));
  const changedWords = Map.groupBy(blocksIn(lines).flatMap(changedWordsIn), ({ line }) => line);
  return lines.map((line) => ({ mark: line.mark, spans: spansOf(line.text, changedWords.get(line) ?? []) }));
};
