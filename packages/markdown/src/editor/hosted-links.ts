import { type EditorState, Facet } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";
import { destinationOf, linkPartsOf, unescape } from "@starlight/markdown-syntax";
import { createStore, type ReadableStore } from "@starlight/store";

export interface HostedLink {
  readonly url: string;
  readonly label: string;
}

interface Host<Link> {
  readonly key: string;
  readonly link: Link;
  readonly element: HTMLElement;
}

export type Hosts<Link> = ReadableStore<ReadonlyArray<Host<Link>>>;

const linkHosts = Facet.define<Hosts<HostedLink>>();

export const selectedLinks = Facet.define<(view: EditorView) => HostedLink | undefined>();

export const hostedLinkAt = (state: EditorState, target: EventTarget | null) =>
  state
    .facet(linkHosts)
    .flatMap((hosts) => hosts.get())
    .find(({ element }) => target instanceof Node && element.contains(target))?.link;

export const selectedLinkOf = (view: EditorView) =>
  view.state
    .facet(selectedLinks)
    .map((linkIn) => linkIn(view))
    .find((link) => link !== undefined);

export const sameLink = (a: HostedLink, b: HostedLink) => a.url === b.url && a.label === b.label;

export const inlineLinkOf = (state: EditorState, node: SyntaxNode): HostedLink | undefined => {
  const parts = linkPartsOf(node);
  if (!parts?.destination) return undefined;
  const { from, to, destination } = parts;
  return {
    url: destinationOf(state.sliceDoc(destination.from, destination.to)),
    label: unescape(state.sliceDoc(from, to)),
  };
};

export const createHosts = <Link>() => {
  const hosts = createStore<ReadonlyArray<Host<Link>>>([]);
  const store: Hosts<Link> = hosts;
  return {
    store,
    mount: (element: HTMLElement, link: Link) =>
      hosts.set([...hosts.get(), { key: crypto.randomUUID(), link, element }]),
    update: (element: HTMLElement, link: Link) =>
      hosts.set(hosts.get().map((host) => (host.element === element ? { ...host, link } : host))),
    unmount: (element: HTMLElement) => hosts.set(hosts.get().filter((host) => host.element !== element)),
  };
};

export const createLinkHosts = <Link extends HostedLink>() => {
  const hosts = createHosts<Link>();
  return { ...hosts, extension: linkHosts.of(hosts.store) };
};

export type LinkHostRegistry = ReturnType<typeof createLinkHosts<HostedLink>>;
