import { LinkSquare02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { AgentProcess, ProcessPage } from "@starlight/client";
import { IconButton, Menu } from "@starlight/ui";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { pageAddress } from "./page-address.ts";

const openInBrowser = (page: ProcessPage) => window.open(`http://${pageAddress(page)}`);

export const OpenButton = ({ process: { name, status } }: { readonly process: AgentProcess }) => {
  const pages = status._tag === "Running" ? status.pages : [];
  const button = { size: "sm", icon: LinkSquare02Icon, label: `Open ${reveal(name)}` } as const;
  return pages.length > 1 ? (
    <Menu.Root>
      <Menu.Trigger render={<IconButton {...button} tooltip={false} />} />
      <Menu.Popup align="end">
        {pages.map((page) => (
          <Menu.Item key={page.port} icon={LinkSquare02Icon} onClick={() => openInBrowser(page)}>
            <span className="max-w-72 truncate">{pageAddress(page)}</span>
          </Menu.Item>
        ))}
      </Menu.Popup>
    </Menu.Root>
  ) : (
    pages.map((page) => <IconButton key={page.port} {...button} onClick={() => openInBrowser(page)} />)
  );
};
