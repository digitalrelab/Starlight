import { MCP_SERVER_NAMES, type McpServerId } from "@starlight/client";
import type { IconProps } from "@starlight/icons";
import { RunwayIcon } from "./runway-icon.ts";

interface McpServerLook {
  readonly icon: IconProps["icon"];
  readonly tile: string;
  readonly name: string;
}

export const MCP_SERVER_LOOKS: Readonly<Record<McpServerId, McpServerLook>> = {
  runway: { icon: RunwayIcon, tile: "bg-neutral text-default", name: MCP_SERVER_NAMES.runway },
};
