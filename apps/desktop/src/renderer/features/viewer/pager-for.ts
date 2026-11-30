export const pagerFor = <Item extends object>(
  items: ReadonlyArray<Item>,
  index: number,
  onShow: (item: Item) => void,
) => {
  if (items.length < 2) return null;
  const previous = items[index - 1];
  const next = index < 0 ? undefined : items[index + 1];
  return {
    onPrevious: previous && (() => onShow(previous)),
    onNext: next && (() => onShow(next)),
  };
};
