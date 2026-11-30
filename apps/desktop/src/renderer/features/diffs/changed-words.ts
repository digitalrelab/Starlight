import { diffArrays } from "diff";

const MAX_EDITS = 200;
const MAX_BLOCK_LENGTH = 10_000;
const LETTER_OR_NUMBER = /[\p{L}\p{N}]/u;

const segmenter = new Intl.Segmenter(undefined, { granularity: "word" });

interface Span {
  readonly text: string;
  readonly changed: boolean;
}

export interface Line {
  readonly mark: string;
  readonly text: string;
}

export type Block = ReadonlyArray<Line>;

interface Word {
  readonly line: Line;
  readonly start: number;
  readonly text: string;
}

type WordsByLine = ReadonlyMap<Line, ReadonlyArray<Word>>;

const NO_WORDS: WordsByLine = new Map();

const wordsIn = (lines: Block) =>
  lines.flatMap((line) =>
    Array.from(segmenter.segment(line.text), ({ index, segment }): Word => ({
      line,
      start: index,
      text: segment,
    })).filter(({ text }) => text.trim() !== ""),
  );

const findChangedWords = (block: Block): WordsByLine => {
  const removed = block.filter(({ mark }) => mark === "-");
  const added = block.filter(({ mark }) => mark === "+");
  const length = block.reduce((total, { text }) => total + text.length, 0);
  if (removed.length === 0 || added.length === 0 || length > MAX_BLOCK_LENGTH) return NO_WORDS;
  const before = wordsIn(removed);
  const after = wordsIn(added);
  const editsKeepingHalf = Math.max(before.length, after.length);
  const changes = diffArrays(before, after, {
    comparator: (left, right) => left.text === right.text,
    maxEditLength: Math.min(editsKeepingHalf, MAX_EDITS),
  });
  const changed = (changes ?? []).flatMap((change) => (change.added || change.removed ? change.value : []));
  return Map.groupBy(changed, ({ line }) => line);
};

const changedWords = new WeakMap<Block, WordsByLine>();

const changedWordsIn = (block: Block) => {
  const known = changedWords.get(block);
  if (known) return known;
  const words = findChangedWords(block);
  changedWords.set(block, words);
  return words;
};

export const spansOf = (line: Line, block: Block | null): ReadonlyArray<Span> => {
  const { text } = line;
  const spans: Array<{ text: string; readonly changed: boolean }> = [];
  let end = 0;
  for (const word of (block && changedWordsIn(block).get(line)) ?? []) {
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
