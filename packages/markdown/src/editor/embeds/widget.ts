import { EditorView, WidgetType } from "@codemirror/view";
import { createLinkHosts, type HostedLink, sameLink } from "#editor/hosted-links.ts";

export const EMBED_CONTROLS = "data-embed-controls";

const ESTIMATED_HEIGHT = 320;
const ERASERS = new Set(["Backspace", "Delete"]);

export interface EmbedActions {
  readonly select: () => void;
  readonly editText: () => void;
  readonly remove: () => void;
}

export interface EmbedLink extends HostedLink, EmbedActions {
  readonly editor: HTMLElement;
}

export type ActionsOf = (view: EditorView, element: HTMLElement) => EmbedActions;

export const isOnEmbedControls = (target: EventTarget | null) =>
  target instanceof Element && target.closest(`[${EMBED_CONTROLS}]`) !== null;

export const createEmbedHosts = (actionsOf: ActionsOf) => {
  const links = createLinkHosts<EmbedLink>();
  const heights = new Map<string, number>();

  const heightOf = (url: string) => heights.get(url) ?? ESTIMATED_HEIGHT;

  const resizes = new ResizeObserver((entries) => {
    for (const { target, borderBoxSize } of entries) {
      const host = links.store.get().find(({ element }) => element === target);
      const [box] = borderBoxSize;
      if (!host || !box) continue;
      if (target.hasChildNodes()) heights.set(host.content.url, box.blockSize);
      EditorView.findFromDOM(host.element)?.requestMeasure();
    }
  });

  const embedOf = (view: EditorView, element: HTMLElement, link: HostedLink): EmbedLink => ({
    ...link,
    ...actionsOf(view, element),
    editor: view.contentDOM,
  });

  return {
    store: links.store,
    extension: links.extension,
    heightOf,
    mount: (view: EditorView, element: HTMLElement, link: HostedLink) => {
      const embed = embedOf(view, element, link);
      element.style.setProperty("--md-embed-reserved", `${heightOf(link.url)}px`);
      element.addEventListener("mousedown", ({ button, target }) => {
        if (button === 2 || isOnEmbedControls(target)) embed.select();
      });
      element.addEventListener("keydown", (event) => {
        if (!ERASERS.has(event.key) || event.target instanceof HTMLInputElement) return;
        event.preventDefault();
        embed.remove();
      });
      resizes.observe(element);
      links.mount(element, embed);
    },
    update: (view: EditorView, element: HTMLElement, link: HostedLink) =>
      links.update(element, embedOf(view, element, link)),
    unmount: (element: HTMLElement) => {
      resizes.unobserve(element);
      links.unmount(element);
    },
  };
};

type EmbedHosts = ReturnType<typeof createEmbedHosts>;

export class EmbedWidget extends WidgetType {
  constructor(
    readonly link: HostedLink,
    readonly selected: boolean,
    readonly hosts: EmbedHosts,
  ) {
    super();
  }

  override get estimatedHeight() {
    return this.hosts.heightOf(this.link.url);
  }

  override eq(other: EmbedWidget) {
    return sameLink(other.link, this.link) && other.selected === this.selected;
  }

  toDOM(view: EditorView) {
    const element = document.createElement("div");
    element.className = "md-embed";
    element.toggleAttribute("data-selected", this.selected);
    this.hosts.mount(view, element, this.link);
    return element;
  }

  override updateDOM(element: HTMLElement, view: EditorView, from: this) {
    element.toggleAttribute("data-selected", this.selected);
    if (!sameLink(from.link, this.link)) this.hosts.update(view, element, this.link);
    return true;
  }

  override destroy(element: HTMLElement) {
    this.hosts.unmount(element);
  }

  override ignoreEvent(event: Event) {
    const isRepeatClick = event instanceof MouseEvent && event.detail > 1;
    return isRepeatClick || isOnEmbedControls(event.target);
  }
}
