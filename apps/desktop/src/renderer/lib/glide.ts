import { EASING, GLIDE_MS, isStill } from "@starlight/ui";

export const glide = (element: HTMLElement, from: number, composite: CompositeOperation = "replace") => {
  if (isStill()) return;
  element.animate([{ translate: `0 ${from}px` }, { translate: "none" }], {
    duration: GLIDE_MS,
    easing: EASING,
    composite,
  });
};
