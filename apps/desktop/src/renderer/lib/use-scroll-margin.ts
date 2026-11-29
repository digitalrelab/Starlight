import { type RefObject, useLayoutEffect, useState } from "react";

export const useScrollMargin = (viewport: HTMLElement | null, list: RefObject<HTMLElement | null>) => {
  const [margin, setMargin] = useState(0);

  useLayoutEffect(() => {
    const element = list.current;
    const content = viewport?.firstElementChild;
    if (!element || !content) return;
    const observer = new ResizeObserver(() => {
      const top = element.getBoundingClientRect().top - viewport.getBoundingClientRect().top;
      setMargin(Math.round(top + viewport.scrollTop));
    });
    observer.observe(content);
    observer.observe(element);
    return () => observer.disconnect();
  }, [viewport, list]);

  return margin;
};
