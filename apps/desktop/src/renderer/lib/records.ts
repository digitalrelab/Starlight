const STORE = "records";

const openDatabase = (name: string) =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(name);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

export const defineRecords = <Value extends { readonly id: string }>(name: string) => {
  let opened: Promise<IDBDatabase> | undefined;

  const forget = () => {
    opened = undefined;
  };

  const open = () => {
    if (opened) return opened;
    opened = openDatabase(name);
    opened.then((database) => {
      database.onclose = forget;
    }, forget);
    return opened;
  };

  const transact = async <Result>(mode: IDBTransactionMode, use: (store: IDBObjectStore) => Result) => {
    const database = await open();
    return new Promise<Result>((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const result = use(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () => reject(transaction.error);
    });
  };

  return {
    list: async (): Promise<ReadonlyArray<Value>> =>
      (await transact("readonly", (store) => store.getAll())).result,
    put: (values: ReadonlyArray<Value>) =>
      transact("readwrite", (store) => {
        for (const value of values) store.put(value);
      }),
    remove: (ids: ReadonlyArray<string>) =>
      transact("readwrite", (store) => {
        for (const id of ids) store.delete(id);
      }),
  };
};
