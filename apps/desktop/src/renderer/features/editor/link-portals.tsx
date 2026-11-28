import type { HostedLink, LinkHosts } from "@starlight/markdown/editor";
import { useStore } from "@starlight/store";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";

interface Props {
  readonly hosts: LinkHosts;
  readonly render: (link: HostedLink) => ReactNode;
}

export const LinkPortals = ({ hosts, render }: Props) =>
  useStore(hosts).map(({ key, element, link }) => createPortal(render(link), element, key));
