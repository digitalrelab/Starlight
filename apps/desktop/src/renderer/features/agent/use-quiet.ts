import { useEffect, useState } from "react";

export const useQuiet = (value: unknown, delayMs: number) => {
  const [settled, setSettled] = useState<{ readonly value: unknown } | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setSettled({ value }), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return settled !== null && Object.is(settled.value, value);
};
