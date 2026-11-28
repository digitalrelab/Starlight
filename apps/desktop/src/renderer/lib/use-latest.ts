import { useLayoutEffect, useRef, useState } from "react";

export const useLatest = <Value>(value: Value) => {
  const latest = useRef(value);
  useLayoutEffect(() => {
    latest.current = value;
  });
  const [read] = useState(() => () => latest.current);
  return read;
};
