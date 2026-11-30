import { LinkSquare02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { AgentProcess } from "@starlight/client";
import { IconButton, Menu } from "@starlight/ui";
import { reveal } from "#renderer/lib/hidden-characters.ts";

const openInBrowser = (port: number) => window.open(`http://localhost:${port}`);

export const OpenButton = ({ process: { name, status } }: { readonly process: AgentProcess }) => {
  const ports = status._tag === "Running" ? status.ports : [];
  const button = { size: "sm", icon: LinkSquare02Icon, label: `Open ${reveal(name)}` } as const;
  return ports.length > 1 ? (
    <Menu.Root>
      <Menu.Trigger render={<IconButton {...button} tooltip={false} />} />
      <Menu.Popup align="end">
        {ports.map((port) => (
          <Menu.Item key={port} icon={LinkSquare02Icon} onClick={() => openInBrowser(port)}>
            localhost:{port}
          </Menu.Item>
        ))}
      </Menu.Popup>
    </Menu.Root>
  ) : (
    ports.map((port) => <IconButton key={port} {...button} onClick={() => openInBrowser(port)} />)
  );
};
