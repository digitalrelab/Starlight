import { createContext, use, useEffect, useEffectEvent } from "react";

export const EscapeHandlers = createContext(new Set<() => void>());

export const useEscape = (run: (() => void) | undefined) => {
  const handlers = use(EscapeHandlers);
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
