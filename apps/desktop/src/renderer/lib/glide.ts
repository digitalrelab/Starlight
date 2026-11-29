import { EASING, isStill } from "@starlight/ui";

export const glide = (element: HTMLElement, from: number, composite: CompositeOperation = "replace") => {
  if (from === 0 || isStill()) return;
  element.animate([{ translate: `0 ${from}px` }, { translate: "none" }], {
    duration: 300,
    easing: EASING,
    composite,
  });
};
