import { createStore, type Store } from "@starlight/store";
import { closePopups } from "@starlight/ui";

const opened = createStore<symbol | null>(null);

export const closeOverlays = () => {
  closePopups();
  opened.set(null);
};

window.addEventListener("popstate", closeOverlays);

export const defineLauncher = (): Store<boolean> => {
  const launcher = Symbol();
  const get = () => opened.get() === launcher;
  return {
    subscribe: opened.subscribe,
    get,
    set: (open) => {
      if (open) {
        closePopups();
        opened.set(launcher);
      } else if (get()) opened.set(null);
    },
  };
};
