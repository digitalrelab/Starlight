import type { ReadableStore } from "@starlight/store";

const windowStore = <Value>(
  get: () => Value,
  ...events: ReadonlyArray<keyof WindowEventMap>
): ReadableStore<Value> => ({
  get,
  subscribe: (listener) => {
    const subscription = new AbortController();
    for (const event of events) window.addEventListener(event, listener, { signal: subscription.signal });
    return () => subscription.abort();
  },
});

export const windowFocus = windowStore(() => document.hasFocus(), "focus", "blur");

export const windowWidth = windowStore(() => window.innerWidth, "resize");
