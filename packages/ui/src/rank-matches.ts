import { matchSorter, rankings } from "match-sorter";

export const rankMatches = <Item>(
  items: ReadonlyArray<Item>,
  query: string,
  keys: ReadonlyArray<(item: Item) => string>,
): ReadonlyArray<Item> =>
  query === ""
    ? items
    : matchSorter(items, query, {
        keys,
        threshold: rankings.WORD_STARTS_WITH,
        baseSort: () => 0,
      });
