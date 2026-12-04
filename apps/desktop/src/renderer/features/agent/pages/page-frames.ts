import { monitorForExternal } from "@atlaskit/pragmatic-drag-and-drop/adapter/monitor-for-external";
import { containsFiles } from "@atlaskit/pragmatic-drag-and-drop/utils/contains-files";
import { fitPageHeight, type PagePart } from "@starlight/client";
import { closePopups } from "@starlight/ui";
import { PAGE_SANDBOX, PageMessage, pageUrl } from "#shared/pages.ts";

const PARKED_LIMIT = 3;
const PARKED_MS = 10 * 60 * 1000;
const NEARBY = "100%";
const DRAGGING_FILES = "data-dragging-files";

interface PageSource extends Pick<PagePart, "id" | "title"> {
  readonly token: string;
}

interface Slot {
  readonly element: HTMLElement;
  readonly expanded: boolean;
  readonly onHeight: (height: number) => void;
  readonly onEscape: () => void;
}

interface RunningPage {
  readonly source: PageSource;
  readonly slots: Array<Slot>;
  readonly frame: HTMLIFrameElement;
  expiry?: ReturnType<typeof setTimeout>;
}

const running = new Map<string, RunningPage>();

const parking = document.createElement("div");
parking.inert = true;
parking.className = "invisible fixed top-full left-0";

const createFrame = ({ title, token }: PageSource) => {
  const frame = document.createElement("iframe");
  frame.title = title;
  frame.className =
    "absolute inset-0 size-full opacity-0 transition-opacity in-data-dragging-files:pointer-events-none data-loaded:opacity-100";
  frame.setAttribute("sandbox", PAGE_SANDBOX);
  frame.addEventListener("load", () => {
    frame.dataset["loaded"] = "";
  });
  frame.src = pageUrl(token);
  return frame;
};

const move = (frame: HTMLIFrameElement, parent: HTMLElement) => {
  if (frame.parentElement === parent) return;
  if (frame.isConnected && parent.isConnected) parent.moveBefore(frame, null);
  else parent.append(frame);
};

const discard = ({ source, frame, expiry }: RunningPage) => {
  clearTimeout(expiry);
  running.delete(source.id);
  frame.remove();
};

const trimParked = () => {
  const parked = [...running.values()].filter(({ slots }) => slots.length === 0);
  for (const page of parked.slice(0, -PARKED_LIMIT)) discard(page);
};

const park = (page: RunningPage) => {
  const { frame, source } = page;
  if (!parking.isConnected) document.body.append(parking);
  const { offsetWidth, offsetHeight } = frame;
  frame.style.width = `${offsetWidth}px`;
  frame.style.height = `${offsetHeight}px`;
  move(frame, parking);
  running.delete(source.id);
  running.set(source.id, page);
  clearTimeout(page.expiry);
  page.expiry = setTimeout(() => {
    if (page.slots.length === 0 && running.get(source.id) === page) discard(page);
  }, PARKED_MS);
  setTimeout(trimParked);
};

const slotOf = ({ slots }: RunningPage) => slots.findLast(({ expanded }) => expanded) ?? slots.at(-1);

const place = (page: RunningPage) => {
  const slot = slotOf(page);
  if (!slot) return park(page);
  clearTimeout(page.expiry);
  move(page.frame, slot.element);
  page.frame.style.width = "";
  page.frame.style.height = "";
};

const occupy = (source: PageSource, slot: Slot) => {
  const page = running.get(source.id) ?? { source, slots: [], frame: createFrame(source) };
  running.set(source.id, page);
  page.slots.push(slot);
  place(page);
  return () => {
    page.slots.splice(page.slots.indexOf(slot), 1);
    place(page);
  };
};

const scrollerOf = (element: Element | null): Element | null =>
  element === null || /auto|scroll/.test(getComputedStyle(element).overflowY)
    ? element
    : scrollerOf(element.parentElement);

export const mountPage = (source: PageSource, slot: Slot) => {
  let vacate = running.has(source.id) ? occupy(source, slot) : undefined;
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.at(-1)?.isIntersecting) {
        vacate ??= occupy(source, slot);
      } else {
        vacate?.();
        vacate = undefined;
      }
    },
    { root: scrollerOf(slot.element), rootMargin: NEARBY },
  );
  observer.observe(slot.element);
  return () => {
    observer.disconnect();
    vacate?.();
  };
};

window.addEventListener("message", ({ source, data }) => {
  if (source === null || source === window) return;
  const page = [...running.values()].find(({ frame }) => frame.contentWindow === source);
  const slot = page && slotOf(page);
  if (data?.type === PageMessage.escape) slot?.onEscape();
  if (data?.type === PageMessage.height && Number.isFinite(data.value)) {
    slot?.onHeight(fitPageHeight(data.value));
  }
});

window.addEventListener("blur", () => {
  if (document.activeElement instanceof HTMLIFrameElement) closePopups();
});

monitorForExternal({
  canMonitor: containsFiles,
  onDragStart: () => document.documentElement.setAttribute(DRAGGING_FILES, ""),
  onDrop: () => document.documentElement.removeAttribute(DRAGGING_FILES),
});
