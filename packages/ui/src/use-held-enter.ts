import { useEffect } from "react";

export const useHeldEnter = () =>
  useEffect(() => {
    let pressed: EventTarget | null = null;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Enter") return;
      if (!event.repeat) pressed = event.target;
      else if (event.target !== pressed) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);
