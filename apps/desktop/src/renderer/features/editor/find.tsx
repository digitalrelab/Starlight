import { type FindStore, finding } from "@starlight/editor/find";
import { useStore } from "@starlight/store";
import { FindBar } from "@starlight/ui";
import { useState } from "react";

const Find = ({ store }: { readonly store: FindStore }) => {
  const current = useStore(store);
  return current && <FindBar finding={current} />;
};

export const useFind = () => {
  const [{ extension, store }] = useState(finding);
  return { extension, element: <Find store={store} /> };
};
