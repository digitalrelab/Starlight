const ATTRIBUTE = "data-tooltip";
const PAUSE_MS = 1000;
const JITTER_PX = 2;

export interface PausedItem {
  readonly element: Element;
  readonly label: string;
}

export const trackPauses = (list: Element, onChange: (paused: PausedItem | null) => void) => {
  const tracking = new AbortController();
  const { signal } = tracking;
  let hovering = new AbortController();
  let hovered: Element | null = null;
  let pressed = false;
  let paused: PausedItem | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const changes = new MutationObserver(() => {
    if (!paused?.element.isConnected || paused.element.getAttribute(ATTRIBUTE) !== paused.label) reset();
  });

  const reset = () => {
    clearTimeout(timer);
    timer = undefined;
    if (!paused) return;
    paused = null;
    changes.disconnect();
    onChange(null);
  };

  const pause = () => {
    timer = undefined;
    const label = hovered?.getAttribute(ATTRIBUTE);
    if (!hovered?.matches(":hover") || !label) return;
    paused = { element: hovered, label };
    changes.observe(list, { subtree: true, childList: true, attributeFilter: [ATTRIBUTE] });
    onChange(paused);
  };

  const hover = (element: Element | null) => {
    if (element === hovered) return;
    reset();
    hovered = element;
    pressed = false;
  };

  const leave = () => {
    hovering.abort();
    hover(null);
  };

  const enter = () => {
    hovering.abort();
    hovering = new AbortController();
    const options = { capture: true, signal: hovering.signal };
    window.addEventListener("blur", reset, options);
    window.addEventListener("keydown", ({ key }) => key === "Escape" && reset(), options);
    window.addEventListener(
      "scroll",
      ({ target }) => target instanceof Node && target.contains(hovered) && reset(),
      options,
    );
  };

  const listen = (
    type: "pointerover" | "pointermove" | "pointerdown",
    listener: (event: PointerEvent) => void,
  ) => list.addEventListener(type, (event) => event instanceof PointerEvent && listener(event), { signal });

  list.addEventListener("pointerenter", enter, { signal });
  list.addEventListener("pointerleave", leave, { signal });
  listen("pointerover", ({ target }) =>
    hover(target instanceof Element ? target.closest(`[${ATTRIBUTE}]`) : null),
  );
  listen("pointerdown", () => {
    reset();
    pressed = true;
  });
  listen("pointermove", ({ pointerType, buttons, movementX, movementY }) => {
    if (!hovered || paused || pressed || buttons > 0 || pointerType === "touch") return;
    if (timer !== undefined && Math.hypot(movementX, movementY) < JITTER_PX) return;
    clearTimeout(timer);
    timer = setTimeout(pause, PAUSE_MS);
  });

  return () => {
    tracking.abort();
    leave();
  };
};
