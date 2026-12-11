import type { McpServerId } from "@starlight/contracts";

export const SERVER_URLS: Readonly<Record<McpServerId, URL>> = {
  runway: new URL("https://mcp.runwayml.com/mcp"),
};
