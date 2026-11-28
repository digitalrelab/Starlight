import { type MouseEvent, useEffect, useRef } from "react";
import { isPlain } from "#renderer/lib/selection.ts";

export const useDoubleClick = <Target>(onDoubleClick: (target: Target) => void) => {
  const presses = useRef(0);
  const first = useRef<Target>(undefined);
  const targetOf = (event: MouseEvent) => (event.detail > 1 && isPlain(event) ? first.current : undefined);

  useEffect(() => {
    const count = ({ detail }: globalThis.MouseEvent) => {
      presses.current = detail;
      if (detail === 1) first.current = undefined;
    };
    window.addEventListener("mousedown", count, { capture: true });
    return () => window.removeEventListener("mousedown", count, { capture: true });
  }, []);

  return {
    remember: (target: Target) => {
      if (presses.current === 1) first.current = target;
    },
    handlers: {
      onMouseDownCapture: (event: MouseEvent) => {
        if (targetOf(event)) event.preventDefault();
      },
      onClickCapture: (event: MouseEvent) => {
        if (targetOf(event)) event.stopPropagation();
      },
      onDoubleClickCapture: (event: MouseEvent) => {
        const target = targetOf(event);
        if (!target) return;
        event.stopPropagation();
        onDoubleClick(target);
      },
    },
  };
};
