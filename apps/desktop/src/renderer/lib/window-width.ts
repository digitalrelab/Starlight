import type { ReadableStore } from "@starlight/store";

export const windowWidth: ReadableStore<number> = {
  get: () => window.innerWidth,
  subscribe: (listener) => {
    window.addEventListener("resize", listener);
    return () => window.removeEventListener("resize", listener);
  },
};
