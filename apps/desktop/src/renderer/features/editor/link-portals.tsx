import type { HostedLink, LinkHosts } from "@starlight/markdown/editor";
import { type ReactNode, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

interface Props {
  readonly hosts: LinkHosts;
  readonly render: (link: HostedLink) => ReactNode;
}

export const LinkPortals = ({ hosts, render }: Props) =>
  useSyncExternalStore(hosts.subscribe, hosts.get).map(({ key, element, link }) =>
    createPortal(render(link), element, key),
  );
