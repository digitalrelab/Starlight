import { useEffect, useState } from "react";

const QUIET_MS = 800;

export const useQuiet = (value: unknown) => {
  const [settled, setSettled] = useState<{ readonly value: unknown } | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setSettled({ value }), QUIET_MS);
    return () => clearTimeout(timer);
  }, [value]);

  return settled !== null && Object.is(settled.value, value);
};
