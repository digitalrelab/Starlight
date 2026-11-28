import { useSyncExternalStore } from "react";

const subscribe = (listener: () => void) => {
  window.addEventListener("focus", listener);
  window.addEventListener("blur", listener);
  return () => {
    window.removeEventListener("focus", listener);
    window.removeEventListener("blur", listener);
  };
};

const isFocused = () => document.hasFocus();

export const useWindowFocused = () => useSyncExternalStore(subscribe, isFocused);
