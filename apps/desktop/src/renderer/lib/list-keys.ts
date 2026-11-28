import type { KeyboardEvent } from "react";

export type Step = (from: number, key: string) => number | undefined;

export const verticalStep: Step = (from, key) =>
  key === "ArrowDown" ? from + 1 : key === "ArrowUp" ? from - 1 : undefined;

const unclampedTarget = (key: string, from: number, last: number, step: Step) => {
  if (key === "Home") return 0;
  if (key === "End") return last;
  if (from < 0) return step(0, key) === undefined ? undefined : 0;
  return step(from, key);
};

export const listTarget = (key: string, from: number, last: number, step: Step) => {
  const target = unclampedTarget(key, from, last, step);
  return target === undefined ? undefined : Math.max(0, Math.min(last, target));
};

export const isCommand = (event: KeyboardEvent) =>
  (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey;

export const isDeleteKey = (event: KeyboardEvent) => isCommand(event) && event.key === "Backspace";
