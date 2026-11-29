const PREFIX = "starlight.";
const STORE = "records";
const VERSION = 1;

interface Identified {
  readonly id: string;
}

export interface Records<Value extends Identified> {
  readonly list: () => Promise<ReadonlyArray<Value>>;
  readonly put: (values: ReadonlyArray<Value>) => Promise<void>;
  readonly remove: (ids: ReadonlyArray<string>) => Promise<void>;
}

const openDatabase = (name: string) =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(name, VERSION);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

export const defineRecords = <Value extends Identified>(name: string): Records<Value> => {
  let opened: Promise<IDBDatabase> | undefined;

  const forget = () => {
    opened = undefined;
  };

  const open = () => {
    opened ??= openDatabase(PREFIX + name).then((database) => {
      database.onclose = forget;
      return database;
    });
    opened.catch(forget);
    return opened;
  };

  const transact = async <Result>(mode: IDBTransactionMode, use: (store: IDBObjectStore) => () => Result) => {
    const database = await open();
    return new Promise<Result>((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const read = use(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(read());
      transaction.onabort = () => reject(transaction.error);
    });
  };

  return {
    list: () =>
      transact("readonly", (store) => {
        const request: IDBRequest<Array<Value>> = store.getAll();
        return () => request.result;
      }),
    put: (values) =>
      transact("readwrite", (store) => {
        for (const value of values) store.put(value);
        return () => undefined;
      }),
    remove: (ids) =>
      transact("readwrite", (store) => {
        for (const id of ids) store.delete(id);
        return () => undefined;
      }),
  };
};
