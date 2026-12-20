import { createContext, use, useEffect, useEffectEvent } from "react";
import { useShortcuts } from "./shortcuts.tsx";

export const EscapeHandlers = createContext<Set<() => void> | null>(null);

export const useEscape = (run: (() => void) | undefined) => {
  const handlers = use(EscapeHandlers);
  useShortcuts(!handlers && run ? [{ shortcut: ["Escape"], run }] : []);
  const escape = useEffectEvent(() => run?.());
  const active = run !== undefined;

  useEffect(() => {
    if (!handlers || !active) return;
    const handler = () => escape();
    handlers.add(handler);
    return () => {
      handlers.delete(handler);
    };
  }, [handlers, active]);
};
