import { monitorForExternal } from "@atlaskit/pragmatic-drag-and-drop/adapter/monitor-for-external";
import { containsFiles } from "@atlaskit/pragmatic-drag-and-drop/utils/contains-files";
import { fitPageHeight, type ShownPage } from "@starlight/client";
import { createStore, type Store } from "@starlight/store";
import { closePopups } from "@starlight/ui";
import { PageMessage, pageUrl } from "#shared/pages.ts";

const PARKED_LIMIT = 3;
const DRAGGING_FILES = "data-dragging-files";

export interface PageSource extends Pick<ShownPage, "id" | "title"> {
  readonly token: string;
}

export interface PageSlot {
  readonly element: HTMLElement;
  readonly onHeight: (height: number) => void;
  readonly onEscape: () => void;
}

interface RunningPage {
  readonly source: PageSource;
  readonly slots: Array<PageSlot>;
  frame: HTMLIFrameElement;
}

const running = new Map<string, RunningPage>();
const heights = new Map<string, Store<number | null>>();

const parking = document.createElement("div");
parking.inert = true;
parking.className = "pointer-events-none invisible fixed top-full left-0";

export const pageHeight = (id: string) => {
  const existing = heights.get(id);
  if (existing) return existing;
  const height = createStore<number | null>(null);
  heights.set(id, height);
  return height;
};

const createFrame = ({ title, token }: PageSource) => {
  const frame = document.createElement("iframe");
  frame.title = title;
  frame.className =
    "absolute inset-0 size-full opacity-0 transition-opacity in-data-dragging-files:pointer-events-none data-loaded:opacity-100";
  frame.setAttribute("sandbox", "allow-scripts allow-forms");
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

const park = (page: RunningPage) => {
  const { frame, source } = page;
  if (!parking.isConnected) document.body.append(parking);
  const { offsetWidth, offsetHeight } = frame;
  frame.style.width = `${offsetWidth}px`;
  frame.style.height = `${offsetHeight}px`;
  move(frame, parking);
  running.delete(source.id);
  running.set(source.id, page);
  const parked = [...running.values()].filter(({ slots }) => slots.length === 0);
  for (const oldest of parked.slice(0, -PARKED_LIMIT)) {
    running.delete(oldest.source.id);
    oldest.frame.remove();
  }
};

const place = (page: RunningPage) => {
  const slot = page.slots.at(-1);
  if (!slot) return park(page);
  move(page.frame, slot.element);
  page.frame.style.width = "";
  page.frame.style.height = "";
};

export const mountPage = (source: PageSource, slot: PageSlot) => {
  const page = running.get(source.id) ?? { source, slots: [], frame: createFrame(source) };
  running.set(source.id, page);
  page.slots.push(slot);
  place(page);
  return () => {
    page.slots.splice(page.slots.indexOf(slot), 1);
    place(page);
  };
};

export const reloadPage = (id: string) => {
  const page = running.get(id);
  if (!page) return;
  page.frame.remove();
  page.frame = createFrame(page.source);
  place(page);
};

window.addEventListener("message", ({ source, data }) => {
  if (source === null || source === window) return;
  const slot = [...running.values()].find(({ frame }) => frame.contentWindow === source)?.slots.at(-1);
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
