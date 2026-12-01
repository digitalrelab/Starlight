import type { KeyboardEvent } from "react";

export const isPressKey = (key: string) => key === "Enter" || key === " ";

const ignorePress = (event: KeyboardEvent) => {
  if (!isPressKey(event.key)) return;
  event.preventDefault();
  event.stopPropagation();
};

export const closingGuard = (open: boolean) => {
  const guard = open ? undefined : ignorePress;
  return { onKeyDownCapture: guard, onKeyUpCapture: guard };
};
