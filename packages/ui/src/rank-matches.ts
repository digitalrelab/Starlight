import { matchSorter, rankings } from "match-sorter";

const THRESHOLDS = { wordStart: rankings.WORD_STARTS_WITH, anywhere: rankings.CONTAINS };

interface Options<Item> {
  readonly keys: ReadonlyArray<keyof Item & string>;
  readonly matchAt: keyof typeof THRESHOLDS;
}

export const rankMatches = <Item>(
  items: ReadonlyArray<Item>,
  query: string,
  { keys, matchAt }: Options<Item>,
): ReadonlyArray<Item> =>
  query === ""
    ? items
    : matchSorter(items, query, { keys, threshold: THRESHOLDS[matchAt], baseSort: () => 0 });
