import { destinationOf, unescape } from "@starlight/markdown-syntax";
import { type EditorState, Facet } from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";
import { createStore, type ReadableStore } from "@starlight/store";

export interface HostedLink {
  readonly url: string;
  readonly label: string;
}

interface LinkHost<Link extends HostedLink> {
  readonly key: string;
  readonly link: Link;
  readonly element: HTMLElement;
}

export type LinkHosts<Link extends HostedLink = HostedLink> = ReadableStore<ReadonlyArray<LinkHost<Link>>>;

const linkHosts = Facet.define<LinkHosts>();

export const hostedLinkAt = (state: EditorState, target: Element) =>
  state
    .facet(linkHosts)
    .flatMap((hosts) => hosts.get())
    .find(({ element }) => element.contains(target))?.link;

export const sameLink = (a: HostedLink, b: HostedLink) => a.url === b.url && a.label === b.label;

export const inlineLinkOf = (state: EditorState, node: SyntaxNode): HostedLink | undefined => {
  const [open, close] = node.getChildren("LinkMark");
  const target = node.getChild("URL");
  if (!open || !close || !target) return undefined;
  return {
    url: destinationOf(state.sliceDoc(target.from, target.to)),
    label: unescape(state.sliceDoc(open.to, close.from)),
  };
};

export const createLinkHosts = <Link extends HostedLink>() => {
  const hosts = createStore<ReadonlyArray<LinkHost<Link>>>([]);
  const store: LinkHosts<Link> = hosts;
  return {
    store,
    extension: linkHosts.of(store),
    mount: (element: HTMLElement, link: Link) =>
      hosts.set([...hosts.get(), { key: crypto.randomUUID(), link, element }]),
    update: (element: HTMLElement, link: Link) =>
      hosts.set(hosts.get().map((host) => (host.element === element ? { ...host, link } : host))),
    unmount: (element: HTMLElement) => hosts.set(hosts.get().filter((host) => host.element !== element)),
  };
};

export type LinkHostRegistry = ReturnType<typeof createLinkHosts<HostedLink>>;
