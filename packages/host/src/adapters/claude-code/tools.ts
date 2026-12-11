import type { McpSdkServerConfigWithInstance, Query } from "@anthropic-ai/claude-agent-sdk";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  type CallToolResult,
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import type { StartedStep } from "@starlight/contracts";
import type { AgentToolkit, AgentToolResult } from "@starlight/core";
import { Effect } from "effect";
import { startedBy } from "#adapters/agent.ts";

const SERVER = "starlight";

const PREFIX = `mcp__${SERVER}__`;

const TOOL_USE_ID_KEY = "claudecode/toolUseId";

export const isStarlightTool = (qualified: string) => qualified.startsWith(PREFIX);

export const toolNameOf = (qualified: string) =>
  isStarlightTool(qualified) ? qualified.slice(PREFIX.length) : qualified;

type Callers = ReadonlyMap<string, string>;

const namesOf = ({ tools }: AgentToolkit) => tools.map(({ name }) => name).join("\n");

const stepOf = (callers: Callers, meta: Readonly<Record<string, unknown>> = {}): StartedStep | null => {
  const id = meta[TOOL_USE_ID_KEY];
  return typeof id === "string" ? { id, ...startedBy(callers.get(id)) } : null;
};

const toCallToolResult = ({ content, failed }: AgentToolResult): CallToolResult => ({
  content: content.map((item) =>
    item._tag === "Text"
      ? { type: "text", text: item.text }
      : { type: "image", data: item.data, mimeType: item.mediaType },
  ),
  isError: failed,
});

const createServer = (initial: AgentToolkit, callers: Callers) => {
  let toolkit = initial;
  const instance = new McpServer(
    { name: SERVER, version: "1" },
    { capabilities: { tools: { listChanged: true } } },
  );
  instance.server.setRequestHandler(ListToolsRequestSchema, () => ({
    tools: toolkit.tools.map(({ name, description, parameters, onDemand }) => ({
      name,
      description,
      inputSchema: { ...parameters, type: "object" as const },
      _meta: { "anthropic/alwaysLoad": !onDemand },
    })),
  }));
  instance.server.setRequestHandler(CallToolRequestSchema, ({ params }, { signal }) =>
    Effect.runPromise(toolkit.call(params.name, params.arguments ?? {}, stepOf(callers, params._meta)), {
      signal,
    }).then(toCallToolResult),
  );
  return {
    config: { type: "sdk", name: SERVER, instance } satisfies McpSdkServerConfigWithInstance,
    use: async (next: AgentToolkit) => {
      const changed = namesOf(next) !== namesOf(toolkit);
      toolkit = next;
      if (changed) await instance.server.sendToolListChanged();
    },
  };
};

export const makeToolServer = () => {
  const callers = new Map<string, string>();
  let server: ReturnType<typeof createServer> | undefined;

  return {
    recordCaller: (toolUseId: string, subagentId: string | undefined) => {
      if (subagentId !== undefined) callers.set(toolUseId, subagentId);
    },
    use: async (query: Query, toolkit: AgentToolkit) => {
      callers.clear();
      if (server) return server.use(toolkit);
      const created = createServer(toolkit, callers);
      await query.setMcpServers({ [SERVER]: created.config });
      server = created;
    },
  };
};
