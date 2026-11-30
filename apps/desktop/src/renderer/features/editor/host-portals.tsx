import type { Hosts } from "@starlight/markdown/editor";
import { useStore } from "@starlight/store";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";

interface Props<Content> {
  readonly hosts: Hosts<Content>;
  readonly render: (content: Content) => ReactNode;
}

export const HostPortals = <Content,>({ hosts, render }: Props<Content>) =>
  useStore(hosts).map(({ key, element, content }) => createPortal(render(content), element, key));
