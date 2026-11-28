import { createContext, use, useEffect, useEffectEvent } from "react";

export const EscapeHandlers = createContext<Set<() => void> | null>(null);

export const useEscape = (run: (() => void) | undefined) => {
  const handlers = use(EscapeHandlers);
  if (handlers === null) throw new Error("useEscape needs a Theater");
  const escape = useEffectEvent(() => run?.());
  const active = run !== undefined;

  useEffect(() => {
    if (!active) return;
    const handler = () => escape();
    handlers.add(handler);
    return () => {
      handlers.delete(handler);
    };
  }, [handlers, active]);
};
