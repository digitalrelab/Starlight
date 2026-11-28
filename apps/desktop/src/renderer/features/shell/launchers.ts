import { defineStore, type Store } from "#renderer/lib/store.ts";

const opened = defineStore<string | null>(null);

export const defineLauncher = (name: string): Store<boolean> => ({
  subscribe: opened.subscribe,
  get: () => opened.get() === name,
  set: (open) => {
    if (open) opened.set(name);
    else if (opened.get() === name) opened.set(null);
  },
});
