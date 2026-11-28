import { syntaxTree } from "@codemirror/language";
import {
  type EditorState,
  RangeSetBuilder,
  StateField,
  type Text,
  type Transaction,
  type TransactionSpec,
} from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView, WidgetType } from "@codemirror/view";
import { createLinkHosts, type HostedLink, inlineLinkOf, sameLink } from "./hosted-links.ts";

export const EMBED_OPENER = "![";
const ESTIMATED_HEIGHT = 320;

export const insertEmbed = (from: number, to: number, url: string): TransactionSpec => {
  const embed = `${EMBED_OPENER}](${url})`;
  return {
    changes: { from, to, insert: embed },
    selection: { anchor: from + embed.length },
    scrollIntoView: true,
  };
};

const createEmbedHosts = () => {
  const links = createLinkHosts();
  const heights = new Map<string, number>();

  const heightOf = (url: string) => heights.get(url) ?? ESTIMATED_HEIGHT;

  const resizes = new ResizeObserver((entries) => {
    for (const { target, contentRect } of entries) {
      const host = links.store.get().find(({ element }) => element === target);
      if (!host) continue;
      if (target.hasChildNodes()) heights.set(host.link.url, contentRect.height);
      EditorView.findFromDOM(host.element)?.requestMeasure();
    }
  });

  return {
    store: links.store,
    heightOf,
    mount: (element: HTMLElement, link: HostedLink) => {
      element.style.setProperty("--md-embed-reserved", `${heightOf(link.url)}px`);
      resizes.observe(element);
      links.mount(element, link);
    },
    update: links.update,
    unmount: (element: HTMLElement) => {
      resizes.unobserve(element);
      links.unmount(element);
    },
  };
};

type EmbedHosts = ReturnType<typeof createEmbedHosts>;

class Embed extends WidgetType {
  constructor(
    readonly link: HostedLink,
    readonly hosts: EmbedHosts,
  ) {
    super();
  }

  override get estimatedHeight() {
    return this.hosts.heightOf(this.link.url);
  }

  override eq(other: Embed) {
    return sameLink(other.link, this.link);
  }

  toDOM() {
    const element = document.createElement("div");
    element.className = "md-embed";
    this.hosts.mount(element, this.link);
    return element;
  }

  override updateDOM(element: HTMLElement) {
    this.hosts.update(element, this.link);
    return true;
  }

  override destroy(element: HTMLElement) {
    this.hosts.unmount(element);
  }
}

const openingsIn = (doc: Text, from: number, to: number) => {
  const text = doc.sliceString(from, to);
  const openings: Array<number> = [];
  for (
    let at = text.indexOf(EMBED_OPENER);
    at !== -1;
    at = text.indexOf(EMBED_OPENER, at + EMBED_OPENER.length)
  )
    openings.push(from + at);
  return openings;
};

const openingsAfter = (openings: ReadonlyArray<number>, { changes, newDoc }: Transaction) => {
  const touched: Array<{ readonly from: number; readonly to: number }> = [];
  changes.iterChangedRanges((_fromA, _toA, from, to) =>
    touched.push({ from: Math.max(0, from - 1), to: to + 1 }),
  );
  const kept = openings
    .map((at) => changes.mapPos(at, 1))
    .filter((at) => !touched.some(({ from, to }) => from <= at && at <= to));
  const found = touched.flatMap(({ from, to }) => openingsIn(newDoc, from, to + EMBED_OPENER.length));
  return [...new Set([...kept, ...found])].sort((a, b) => a - b);
};

const embedAt = (state: EditorState, opening: number) => {
  const image = syntaxTree(state).resolveInner(opening, 1).parent;
  const paragraph = image?.parent;
  if (image?.name !== "Image" || image.from !== opening || paragraph?.name !== "Paragraph") return undefined;
  const line = state.doc.lineAt(opening);
  if (image.to > line.to) return undefined;
  const around =
    state.sliceDoc(Math.max(line.from, paragraph.from), image.from) + state.sliceDoc(image.to, line.to);
  const link = around.trim() === "" ? inlineLinkOf(state, image) : undefined;
  return link && { link, lineEnd: line.to };
};

interface Embeds {
  readonly openings: ReadonlyArray<number>;
  readonly decorations: DecorationSet;
}

export const embedPreviews = (recognizes: (url: string) => boolean) => {
  const hosts = createEmbedHosts();

  const embedsOf = (state: EditorState, openings: ReadonlyArray<number>): Embeds => {
    const builder = new RangeSetBuilder<Decoration>();
    for (const opening of openings) {
      const embed = embedAt(state, opening);
      if (!embed || !recognizes(embed.link.url)) continue;
      const widget = new Embed(embed.link, hosts);
      builder.add(embed.lineEnd, embed.lineEnd, Decoration.widget({ widget, block: true, side: 1 }));
    }
    return { openings, decorations: builder.finish() };
  };

  const extension = StateField.define<Embeds>({
    create: (state) => embedsOf(state, openingsIn(state.doc, 0, state.doc.length)),
    update: (embeds, transaction) => {
      const { docChanged, startState, state } = transaction;
      if (!docChanged && syntaxTree(state) === syntaxTree(startState)) return embeds;
      return embedsOf(state, docChanged ? openingsAfter(embeds.openings, transaction) : embeds.openings);
    },
    provide: (field) => EditorView.decorations.from(field, ({ decorations }) => decorations),
  });

  return { extension, hosts: hosts.store };
};
