const ATTRIBUTE = "data-tooltip";
const PAUSE_MS = 1000;
const JITTER_PX = 2;

const layoutTop = (element: Element | null): number =>
  element instanceof HTMLElement ? element.offsetTop + layoutTop(element.offsetParent) : 0;

export interface PausedItem {
  readonly element: Element;
  readonly label: string;
}

export const trackPauses = (list: HTMLElement, onChange: (paused: PausedItem | null) => void) => {
  const tracking = new AbortController();
  const { signal } = tracking;
  let hovering = new AbortController();
  let hovered: Element | null = null;
  let dismissed = false;
  let startX = 0;
  let startY = 0;
  let startTop = 0;
  let paused: PausedItem | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const changes = new MutationObserver(() => {
    const relabeled = paused && paused.element.getAttribute(ATTRIBUTE) !== paused.label;
    if (relabeled || !hovered?.isConnected || layoutTop(hovered) !== startTop) reset();
  });

  const reset = () => {
    clearTimeout(timer);
    timer = undefined;
    changes.disconnect();
    if (!paused) return;
    paused = null;
    onChange(null);
  };

  const dismiss = () => {
    reset();
    dismissed = true;
  };

  const pause = () => {
    timer = undefined;
    const label = hovered?.getAttribute(ATTRIBUTE);
    if (!hovered?.matches(":hover") || !label) return;
    paused = { element: hovered, label };
    onChange(paused);
  };

  const hover = (element: Element | null) => {
    if (element === hovered) return;
    reset();
    hovered = element;
    dismissed = false;
  };

  const leave = () => {
    hovering.abort();
    hover(null);
  };

  const enter = () => {
    hovering.abort();
    hovering = new AbortController();
    const options = { capture: true, signal: hovering.signal };
    window.addEventListener("blur", reset, { signal: hovering.signal });
    window.addEventListener("keydown", ({ key }) => key === "Escape" && paused && dismiss(), options);
    window.addEventListener(
      "scroll",
      ({ target }) => target instanceof Node && target.contains(hovered) && reset(),
      options,
    );
  };

  list.addEventListener("pointerenter", enter, { signal });
  list.addEventListener("pointerleave", leave, { signal });
  list.addEventListener(
    "pointerover",
    ({ target }) => hover(target instanceof Element ? target.closest(`[${ATTRIBUTE}]`) : null),
    { signal },
  );
  list.addEventListener("pointerdown", dismiss, { signal });
  list.addEventListener(
    "pointermove",
    ({ pointerType, buttons, clientX, clientY }) => {
      if (!hovered || paused || dismissed || buttons > 0 || pointerType === "touch") return;
      if (timer !== undefined && Math.hypot(clientX - startX, clientY - startY) < JITTER_PX) return;
      startX = clientX;
      startY = clientY;
      startTop = layoutTop(hovered);
      changes.observe(list, { subtree: true, childList: true, attributeFilter: [ATTRIBUTE, "style"] });
      clearTimeout(timer);
      timer = setTimeout(pause, PAUSE_MS);
    },
    { signal },
  );

  return () => {
    tracking.abort();
    leave();
  };
};
