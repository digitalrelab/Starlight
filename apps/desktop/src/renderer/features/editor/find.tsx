import { type FindStore, finding } from "@starlight/editor/find";
import { FindBar } from "@starlight/ui";
import { useState, useSyncExternalStore } from "react";

interface FindProps {
  readonly store: FindStore;
}

const Find = ({ store }: FindProps) => {
  const current = useSyncExternalStore(store.subscribe, store.get);
  return current && <FindBar finding={current} />;
};

export const useFind = () => {
  const [{ extension, store }] = useState(finding);
  return { extension, element: <Find store={store} /> };
};
