import { EASING, isStill } from "@starlight/ui";

export const GLIDE_MS = 300;

export const glide = (element: HTMLElement, from: number, composite: CompositeOperation = "replace") => {
  if (isStill()) return;
  element.animate([{ translate: `0 ${from}px` }, { translate: "none" }], {
    duration: GLIDE_MS,
    easing: EASING,
    composite,
  });
};
