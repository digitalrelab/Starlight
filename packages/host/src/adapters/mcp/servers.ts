import type { McpServerId } from "@starlight/contracts";
import type { Jobs } from "./jobs.ts";
import { runwayJobs } from "./runway-jobs.ts";

interface Server {
  readonly url: URL;
  readonly jobs: Jobs;
}

export const SERVERS: Readonly<Record<McpServerId, Server>> = {
  runway: { url: new URL("https://mcp.runwayml.com/mcp"), jobs: runwayJobs },
};
