import { type MouseEvent, useEffect, useRef } from "react";
import { isPlain } from "#renderer/features/browser/layouts/events.ts";

export const useDoubleClick = <Target>(onDoubleClick: (target: Target) => void) => {
  const clicked = useRef<Target>(undefined);
  const repeated = (event: MouseEvent) => (event.detail > 1 && isPlain(event) ? clicked.current : undefined);

  useEffect(() => {
    const forget = ({ detail }: globalThis.MouseEvent) => {
      if (detail === 1) clicked.current = undefined;
    };
    window.addEventListener("mousedown", forget, { capture: true });
    return () => window.removeEventListener("mousedown", forget, { capture: true });
  }, []);

  return {
    remember: (target: Target) => {
      clicked.current = target;
    },
    handlers: {
      onMouseDownCapture: (event: MouseEvent) => {
        if (repeated(event)) event.preventDefault();
      },
      onClickCapture: (event: MouseEvent) => {
        if (repeated(event)) event.stopPropagation();
      },
      onDoubleClickCapture: (event: MouseEvent) => {
        const target = repeated(event);
        if (!target) return;
        event.stopPropagation();
        onDoubleClick(target);
      },
    },
  };
};
