import type { HostedLink, LinkHosts } from "@starlight/markdown/editor";
import { type ReactNode, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

interface Props<Link extends HostedLink> {
  readonly hosts: LinkHosts<Link>;
  readonly render: (link: Link) => ReactNode;
}

export const LinkPortals = <Link extends HostedLink>({ hosts, render }: Props<Link>) =>
  useSyncExternalStore(hosts.subscribe, hosts.get).map(({ key, element, link }) =>
    createPortal(render(link), element, key),
  );
