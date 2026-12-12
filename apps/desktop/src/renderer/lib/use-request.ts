import { type Store, useStore } from "@starlight/store";
import { useState } from "react";

export const useRequest = <Request>(store: Store<Request | null>) => {
  const request = useStore(store);
  const [shown, setShown] = useState(request);
  if (request && request !== shown) setShown(request);
  return { shown, open: request !== null, onClose: () => store.set(null) };
};
