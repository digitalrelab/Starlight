import { type MouseEvent, useRef } from "react";
import { isPlain } from "#renderer/features/browser/layouts/events.ts";

export const useDoubleClick = <Target>(onDoubleClick: (target: Target) => void) => {
  const pressed = useRef<EventTarget>(null);
  const clicked = useRef<Target>(undefined);
  const repeated = (event: MouseEvent) => (event.detail > 1 && isPlain(event) ? clicked.current : undefined);

  return {
    remember: (target: Target) => {
      clicked.current = target;
    },
    handlers: {
      onMouseDownCapture: (event: MouseEvent) => {
        if (event.detail === 1) {
          pressed.current = event.target;
          clicked.current = undefined;
        } else if (repeated(event) && event.target !== pressed.current) event.preventDefault();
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
