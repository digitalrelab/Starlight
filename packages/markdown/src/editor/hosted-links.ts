import type { EditorState } from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";
import { createStore, type ReadableStore } from "@starlight/store";
import { destinationOf, unescape } from "#text.ts";

export interface HostedLink {
  readonly url: string;
  readonly label: string;
}

interface LinkHost {
  readonly key: string;
  readonly link: HostedLink;
  readonly element: HTMLElement;
}

export type LinkHosts = ReadableStore<ReadonlyArray<LinkHost>>;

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

export const createLinkHosts = () => {
  const hosts = createStore<ReadonlyArray<LinkHost>>([]);
  const store: LinkHosts = hosts;
  return {
    store,
    mount: (element: HTMLElement, link: HostedLink) =>
      hosts.set([...hosts.get(), { key: crypto.randomUUID(), link, element }]),
    update: (element: HTMLElement, link: HostedLink) =>
      hosts.set(hosts.get().map((host) => (host.element === element ? { ...host, link } : host))),
    unmount: (element: HTMLElement) => hosts.set(hosts.get().filter((host) => host.element !== element)),
  };
};

export type LinkHostRegistry = ReturnType<typeof createLinkHosts>;
