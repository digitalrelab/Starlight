import { useSyncExternalStore } from "react";

const subscribe = (listener: () => void) => {
  document.addEventListener("fullscreenchange", listener);
  return () => document.removeEventListener("fullscreenchange", listener);
};

const fullscreenElement = () =>
  document.fullscreenElement instanceof HTMLElement ? document.fullscreenElement : undefined;

export const useFullscreenElement = () => useSyncExternalStore(subscribe, fullscreenElement);
