import type { HostedLink, LinkHosts } from "@starlight/markdown/editor";
import { useStore } from "@starlight/store";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";

interface Props<Link extends HostedLink> {
  readonly hosts: LinkHosts<Link>;
  readonly render: (link: Link) => ReactNode;
}

export const LinkPortals = <Link extends HostedLink>({ hosts, render }: Props<Link>) =>
  useStore(hosts).map(({ key, element, link }) => createPortal(render(link), element, key));
