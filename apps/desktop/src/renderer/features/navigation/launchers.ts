import { defineStore, type Store } from "#renderer/lib/store.ts";

const opened = defineStore<symbol | null>(null);

export const closeLauncher = () => opened.set(null);

export const defineLauncher = (): Store<boolean> => {
  const launcher = Symbol();
  const get = () => opened.get() === launcher;
  return {
    subscribe: opened.subscribe,
    get,
    set: (open) => {
      if (open) opened.set(launcher);
      else if (get()) opened.set(null);
    },
  };
};
