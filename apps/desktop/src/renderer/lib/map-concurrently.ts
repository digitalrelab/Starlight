export const mapConcurrently = async <A, B>(
  items: ReadonlyArray<A>,
  limit: number,
  map: (item: A) => Promise<B>,
): Promise<ReadonlyArray<B>> => {
  const results: Array<B> = [];
  const remaining = items.entries();
  let settled = false;
  const work = async () => {
    for (const [index, item] of remaining) {
      results[index] = await map(item);
      if (settled) return;
    }
  };
  await Promise.all(Array.from({ length: limit }, work)).finally(() => {
    settled = true;
  });
  return results;
};
