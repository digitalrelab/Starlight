import { type EditorState, Facet } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";
import { destinationOf, inlineCodeOf, linkPartsOf, unescape } from "@starlight/markdown-syntax";
import { createStore, type ReadableStore } from "@starlight/store";

export interface HostedLink {
  readonly url: string;
  readonly label: string;
}

export interface PlacedLink extends HostedLink {
  readonly from: number;
  readonly to: number;
}

interface Host<Content> {
  readonly key: string;
  readonly content: Content;
  readonly element: HTMLElement;
}

export type Hosts<Content> = ReadableStore<ReadonlyArray<Host<Content>>>;

const linkHosts = Facet.define<Hosts<HostedLink>>();

export const linkFollowers = Facet.define<(url: string) => void>();

export const selectedLinks = Facet.define<(view: EditorView) => HostedLink | undefined>();

export const hostedLinkAt = (state: EditorState, target: EventTarget | null) =>
  state
    .facet(linkHosts)
    .flatMap((hosts) => hosts.get())
    .find(({ element }) => target instanceof Node && element.contains(target))?.content;

export const selectedLinkOf = (view: EditorView) =>
  view.state
    .facet(selectedLinks)
    .map((linkIn) => linkIn(view))
    .find((link) => link !== undefined);

export const sameLink = (a: HostedLink, b: HostedLink) => a.url === b.url && a.label === b.label;

const labelOf = (state: EditorState, link: SyntaxNode, from: number, to: number) => {
  const read = (start: number, end: number) => state.sliceDoc(start, end);
  const code = link.getChild("InlineCode");
  return code?.from === from && code.to === to ? inlineCodeOf(code, read) : unescape(read(from, to));
};

export const inlineLinkOf = (state: EditorState, node: SyntaxNode): HostedLink | undefined => {
  const parts = linkPartsOf(node);
  if (!parts?.destination) return undefined;
  const { from, to, destination } = parts;
  return {
    url: destinationOf(state.sliceDoc(destination.from, destination.to)),
    label: labelOf(state, node, from, to),
  };
};

export const createHosts = <Content>() => {
  const hosts = createStore<ReadonlyArray<Host<Content>>>([]);
  const store: Hosts<Content> = hosts;
  return {
    store,
    mount: (element: HTMLElement, content: Content) =>
      hosts.set([...hosts.get(), { key: crypto.randomUUID(), content, element }]),
    update: (element: HTMLElement, content: Content) =>
      hosts.set(hosts.get().map((host) => (host.element === element ? { ...host, content } : host))),
    unmount: (element: HTMLElement) => hosts.set(hosts.get().filter((host) => host.element !== element)),
  };
};

export const createLinkHosts = <Link extends HostedLink>() => {
  const hosts = createHosts<Link>();
  return { ...hosts, extension: linkHosts.of(hosts.store) };
};
