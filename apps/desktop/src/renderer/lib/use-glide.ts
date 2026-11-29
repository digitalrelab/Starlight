import { type RefObject, useLayoutEffect, useRef } from "react";
import { glide } from "./glide.ts";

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
      return {
        element,
        id: element.getAttribute(GLIDE) ?? "",
        top,
        drift: element.getBoundingClientRect().top - origin - top,
      };
    });
    const previous = tops.current;
    tops.current = new Map(rows.map(({ id, top }) => [id, top]));

    for (const { element, id, top, drift } of rows) {
      const settled = previous.get(id);
      if (settled === undefined || settled === top) continue;
      const from = settled + drift;
      glide(element, from - top);
    }
  });
};
