import type { Connection } from "./connection.ts";

export const perConnection = <A>(load: (connection: Connection) => Promise<A>) => {
  const loaded = new WeakMap<Connection, Promise<A>>();
  return (connection: Connection) => {
    const known = loaded.get(connection);
    if (known) return known;
    const loading = load(connection);
    loaded.set(connection, loading);
    void loading.catch(() => loaded.delete(connection));
    return loading;
  };
};
