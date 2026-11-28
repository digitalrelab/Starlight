import { EASING, isStill } from "@starlight/ui";
import { type RefObject, useLayoutEffect, useRef } from "react";

const DURATION_MS = 300;

const GLIDE = "data-glide";

export const glideId = (id: string) => ({ [GLIDE]: id });

export const useGlide = (container: RefObject<HTMLElement | null>) => {
  const tops = useRef<ReadonlyMap<string, number>>(new Map());

  useLayoutEffect(() => {
    const list = container.current;
    if (!list) return;
    const origin = list.getBoundingClientRect().top;
    const rows = [...list.querySelectorAll<HTMLElement>(`[${GLIDE}]`)].map((element) => {
      const top = element.offsetTop;
      const shown = element.getBoundingClientRect();
      return {
        element,
        id: element.getAttribute(GLIDE) ?? "",
        top,
        height: shown.height,
        drift: shown.top - origin - top,
      };
    });
    const previous = tops.current;
    tops.current = new Map(rows.map(({ id, top }) => [id, top]));
    if (isStill()) return;

    for (const { element, id, top, height, drift } of rows) {
      const settled = previous.get(id);
      if (settled === undefined || settled === top) continue;
      const from = settled + drift;
      const isVisible = (at: number) => origin + at + height > 0 && origin + at < window.innerHeight;
      if (!isVisible(from) && !isVisible(top)) continue;
      element.animate([{ translate: `0 ${from - top}px` }, { translate: "none" }], {
        duration: DURATION_MS,
        easing: EASING,
      });
    }
  });
};
