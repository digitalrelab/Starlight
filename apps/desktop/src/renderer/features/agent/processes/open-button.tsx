import { LinkSquare02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { AgentProcess } from "@starlight/client";
import { IconButton, Menu } from "@starlight/ui";
import { reveal } from "#renderer/lib/hidden-characters.ts";

const open = (port: number) => window.open(`http://localhost:${port}`);

export const OpenButton = ({ process: { name, status } }: { readonly process: AgentProcess }) => {
  const [port, ...others] = status._tag === "Running" ? status.ports : [];
  if (port === undefined) return null;
  const button = { size: "sm", icon: LinkSquare02Icon, label: `Open ${reveal(name)}` } as const;
  return others.length === 0 ? (
    <IconButton {...button} onClick={() => open(port)} />
  ) : (
    <Menu.Root>
      <Menu.Trigger render={<IconButton {...button} tooltip={false} />} />
      <Menu.Popup align="end">
        {[port, ...others].map((each) => (
          <Menu.Item key={each} icon={LinkSquare02Icon} onClick={() => open(each)}>
            localhost:{each}
          </Menu.Item>
        ))}
      </Menu.Popup>
    </Menu.Root>
  );
};
