import { useEffect, useState } from "react";

export const useNow = (intervalMs: number, read = Date.now) => {
  const [now, setNow] = useState(read);
  useEffect(() => {
    const timer = setInterval(() => setNow(read()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs, read]);
  return now;
};
