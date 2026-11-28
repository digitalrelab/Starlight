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
    const rows = [...list.querySelectorAll<HTMLElement>(`[${GLIDE}]`)].map((element) => ({
      element,
      id: element.getAttribute(GLIDE) ?? "",
      top: element.offsetTop,
      height: element.offsetHeight,
    }));
    const previous = tops.current;
    tops.current = new Map(rows.map(({ id, top }) => [id, top]));
    if (isStill()) return;

    for (const { element, id, top, height } of rows) {
      const from = previous.get(id);
      if (from === undefined || from === top) continue;
      const isVisible = (at: number) => origin + at + height > 0 && origin + at < window.innerHeight;
      if (!isVisible(from) && !isVisible(top)) continue;
      element.animate([{ translate: `0 ${from - top}px` }, { translate: "none" }], {
        duration: DURATION_MS,
        easing: EASING,
      });
    }
  });
};
