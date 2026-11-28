import type { ReadableStore } from "@starlight/store";

export const windowFocus: ReadableStore<boolean> = {
  get: () => document.hasFocus(),
  subscribe: (listener) => {
    window.addEventListener("focus", listener);
    window.addEventListener("blur", listener);
    return () => {
      window.removeEventListener("focus", listener);
      window.removeEventListener("blur", listener);
    };
  },
};
