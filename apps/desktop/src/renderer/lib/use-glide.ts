import { EASING, isStill } from "@starlight/ui";
import { type RefObject, useLayoutEffect, useRef } from "react";

const DURATION_MS = 300;

export const glideId = (id: string) => ({ "data-glide": id });

export const useGlide = (container: RefObject<HTMLElement | null>) => {
  const tops = useRef<ReadonlyMap<string, number>>(new Map());

  useLayoutEffect(() => {
    const rows = container.current?.querySelectorAll<HTMLElement>("[data-glide]") ?? [];
    const next = new Map<string, number>();
    for (const row of rows) {
      const id = row.dataset["glide"] ?? "";
      const from = tops.current.get(id);
      next.set(id, row.offsetTop);
      if (from === undefined || from === row.offsetTop || isStill()) continue;
      row.animate([{ translate: `0 ${from - row.offsetTop}px` }, { translate: "none" }], {
        duration: DURATION_MS,
        easing: EASING,
      });
    }
    tops.current = next;
  });
};
