export const TOOLTIP_ATTRIBUTE = "data-tooltip";
const PAUSE_MS = 1000;
const WARM_MS = 500;
const JITTER_PX = 2;

const layoutTop = (element: Element | null): number =>
  element instanceof HTMLElement ? element.offsetTop + layoutTop(element.offsetParent) : 0;

export interface PausedItem<Content> {
  readonly element: Element;
  readonly content: Content;
  readonly instant: boolean;
}

export const trackPauses = <Content>(
  list: HTMLElement,
  contentOf: (element: Element) => Content | null,
  onChange: (paused: PausedItem<Content> | null) => void,
) => {
  const tracking = new AbortController();
  const { signal } = tracking;
  let hovering = new AbortController();
  let hovered: Element | null = null;
  let dismissed = false;
  let startX = 0;
  let startY = 0;
  let startTop = 0;
  let paused: PausedItem<Content> | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let warmUntil = 0;

  const changes = new MutationObserver(() => {
    const changed = paused && contentOf(paused.element) !== paused.content;
    if (changed || !hovered?.isConnected || layoutTop(hovered) !== startTop) cool();
  });

  const watch = () => {
    startTop = layoutTop(hovered);
    changes.observe(list, { subtree: true, childList: true, attributeFilter: [TOOLTIP_ATTRIBUTE, "style"] });
  };

  const hide = () => {
    clearTimeout(timer);
    timer = undefined;
    changes.disconnect();
    if (!paused) return;
    paused = null;
    warmUntil = performance.now() + WARM_MS;
    onChange(null);
  };

  const cool = () => {
    hide();
    warmUntil = 0;
  };

  const dismiss = () => {
    cool();
    dismissed = true;
  };

  const show = (instant: boolean) => {
    timer = undefined;
    if (!hovered?.matches(":hover")) return;
    const content = contentOf(hovered);
    if (content === null) return;
    watch();
    paused = { element: hovered, content, instant };
    onChange(paused);
  };

  const hover = (element: Element | null, { pointerType, buttons }: PointerEvent) => {
    if (element === hovered) return;
    const warm = paused !== null || performance.now() < warmUntil;
    hide();
    hovered = element;
    dismissed = false;
    if (warm && buttons === 0 && pointerType !== "touch") show(true);
  };

  const leave = (event: PointerEvent) => {
    hovering.abort();
    hover(null, event);
  };

  const enter = () => {
    hovering.abort();
    hovering = new AbortController();
    const options = { capture: true, signal: hovering.signal };
    window.addEventListener("blur", cool, { signal: hovering.signal });
    window.addEventListener("keydown", () => (paused ? dismiss() : cool()), options);
    window.addEventListener(
      "scroll",
      ({ target }) => target instanceof Node && target.contains(hovered) && cool(),
      options,
    );
  };

  list.addEventListener("pointerenter", enter, { signal });
  list.addEventListener("pointerleave", leave, { signal });
  list.addEventListener(
    "pointerover",
    (event) =>
      hover(event.target instanceof Element ? event.target.closest(`[${TOOLTIP_ATTRIBUTE}]`) : null, event),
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
      watch();
      clearTimeout(timer);
      timer = setTimeout(show, PAUSE_MS, false);
    },
    { signal },
  );

  return () => {
    tracking.abort();
    hovering.abort();
    cool();
  };
};
