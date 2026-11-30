import { useState } from "react";

export const useHeld = <Value>(value: Value, held: boolean): Value => {
  const [latest, setLatest] = useState(() => value);
  if (!held && !Object.is(value, latest)) setLatest(() => value);
  return held ? latest : value;
};
