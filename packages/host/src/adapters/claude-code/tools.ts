import type { McpSdkServerConfigWithInstance, Query } from "@anthropic-ai/claude-agent-sdk";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  type CallToolResult,
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import type { AgentToolkit, AgentToolResult } from "@starlight/core";
import { Effect } from "effect";

const SERVER = "starlight";

const PREFIX = `mcp__${SERVER}__`;

const TOOL_USE_ID_KEY = "claudecode/toolUseId";

export const WEB_SEARCH = "WebSearch";

export const ALLOWED_TOOLS = [`mcp__${SERVER}`, WEB_SEARCH];

const isStarlightTool = (qualified: string) => qualified.startsWith(PREFIX);

export const isAllowedTool = (qualified: string) => isStarlightTool(qualified) || qualified === WEB_SEARCH;

export const toolNameOf = (qualified: string) =>
  isStarlightTool(qualified) ? qualified.slice(PREFIX.length) : qualified;

const stepIdOf = (meta: Readonly<Record<string, unknown>> = {}) => {
  const id = meta[TOOL_USE_ID_KEY];
  return typeof id === "string" ? id : null;
};

const toCallToolResult = ({ content, failed }: AgentToolResult): CallToolResult => ({
  content: content.map((item) =>
    item._tag === "Text"
      ? { type: "text", text: item.text }
      : { type: "image", data: item.data, mimeType: item.mediaType },
  ),
  isError: failed,
});

const createServer = (initial: AgentToolkit) => {
  let toolkit = initial;
  const instance = new McpServer({ name: SERVER, version: "1" }, { capabilities: { tools: {} } });
  instance.server.setRequestHandler(ListToolsRequestSchema, () => ({
    tools: toolkit.tools.map(({ name, description, parameters }) => ({
      name,
      description,
      inputSchema: { ...parameters, type: "object" as const },
      _meta: { "anthropic/alwaysLoad": true },
    })),
  }));
  instance.server.setRequestHandler(CallToolRequestSchema, ({ params }, { signal }) =>
    Effect.runPromise(toolkit.call(params.name, params.arguments ?? {}, stepIdOf(params._meta)), {
      signal,
    }).then(toCallToolResult),
  );
  return {
    config: { type: "sdk", name: SERVER, instance } satisfies McpSdkServerConfigWithInstance,
    use: (next: AgentToolkit) => {
      toolkit = next;
    },
  };
};

export const makeToolServer = () => {
  let server: ReturnType<typeof createServer> | undefined;

  return {
    use: async (query: Query, toolkit: AgentToolkit) => {
      if (server) return server.use(toolkit);
      const created = createServer(toolkit);
      await query.setMcpServers({ [SERVER]: created.config });
      server = created;
    },
  };
};
