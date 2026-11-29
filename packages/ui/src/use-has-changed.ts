import { useState } from "react";

export const useHasChanged = <Value>(value: Value) => {
  const [initial] = useState(value);
  const [changed, setChanged] = useState(false);
  if (value !== initial && !changed) setChanged(true);
  return changed;
};
