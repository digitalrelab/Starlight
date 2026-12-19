export const memoizeAsync = <Key extends object, A>(load: (key: Key) => Promise<A>) => {
  const loads = new WeakMap<Key, Promise<A>>();
  return (key: Key) => {
    const known = loads.get(key);
    if (known) return known;
    const loading = load(key);
    loads.set(key, loading);
    void loading.catch(() => loads.delete(key));
    return loading;
  };
};
