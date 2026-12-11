import {
  isChatImageType,
  MCP_SERVER_NAMES,
  MCP_SERVERS,
  type McpServerId,
  type McpServerStatus,
} from "@starlight/contracts";
import { Array as Arr, Effect, Fiber, Option, Predicate } from "effect";
import { Approvals } from "#agent-access/approvals.ts";
import {
  type AgentContent,
  type AgentStep,
  type McpConnection,
  type McpContent,
  McpServers,
  type McpTool,
} from "#ports.ts";
import { refused } from "./command.ts";
import { phrase, text, type Tool, ToolFailed } from "./tool.ts";

const CONNECT_TIMEOUT = "3 seconds";

const FOLLOWED =
  "Starlight follows this task and shows the result in the chat when it's ready, then tells you. Don't check on it or wait for it. Tell the user it's on its way and end your reply.";

const toolNameOf = (id: McpServerId, name: string) => `${id}_${name}`;

const contentOf = (item: McpContent): AgentContent => {
  switch (item._tag) {
    case "Text":
      return item;
    case "Media":
      return isChatImageType(item.mediaType)
        ? { _tag: "Image", mediaType: item.mediaType, data: item.data }
        : { _tag: "Text", text: `It returned ${item.mediaType} content that can’t be shown.` };
    case "Link":
      return { _tag: "Text", text: `${item.name}: ${item.url}` };
  }
};

const unavailable = (id: McpServerId, status: McpServerStatus) =>
  new ToolFailed({
    message:
      status._tag === "Failed" && !status.canSignIn
        ? `${status.message}.`
        : `${MCP_SERVER_NAMES[id]} isn’t connected. Ask the user to connect it in Settings › MCP servers. Don’t do it yourself.`,
  });

const failureOf = (id: McpServerId) => (error: McpServerStatus | Error) =>
  error instanceof Error ? new ToolFailed({ message: error.message }) : unavailable(id, error);

export const makeMcpTools = Effect.gen(function* () {
  const approvals = yield* Approvals;
  const servers = yield* McpServers;

  const toolOf = (
    id: McpServerId,
    connection: McpConnection,
    { name, description, parameters, readOnly }: McpTool,
  ): Tool => {
    const step: AgentStep = {
      _tag: "Tool",
      title: phrase("Use", `${MCP_SERVER_NAMES[id]}’s \`${name}\``),
      action: readOnly ? "Read" : "Command",
    };
    return {
      name: toolNameOf(id, name),
      description,
      parameters,
      call: (chat, raw, started) =>
        Effect.gen(function* () {
          const input = Predicate.isObject(raw) ? raw : {};
          if (!readOnly) {
            const action = {
              _tag: "McpToolCall",
              server: id,
              tool: name,
              input: JSON.stringify(input, null, 2),
            } as const;
            if (!(yield* approvals.request(chat.id, action, started))) return yield* refused;
          }
          const { content, failed, jobs } = yield* Effect.mapError(
            connection.call(name, input),
            failureOf(id),
          );
          if (jobs.length > 0) yield* chat.generate(id, jobs);
          const followed = jobs.length > 0 ? [{ _tag: "Text" as const, text: FOLLOWED }] : [];
          return { content: [...content.map(contentOf), ...followed], failed };
        }).pipe(Effect.catch((error) => Effect.succeed(text(error.message, true)))),
      step: () => Effect.succeed(step),
    };
  };

  const toolsOf = (id: McpServerId) =>
    servers.connect(id).pipe(
      Effect.flatMap((connection) =>
        Effect.map(connection.tools, (tools) => tools.map((each) => toolOf(id, connection, each))),
      ),
      Effect.forkDetach,
      Effect.flatMap(Fiber.join),
      Effect.timeout(CONNECT_TIMEOUT),
      Effect.orElseSucceed((): ReadonlyArray<Tool> => []),
    );

  return {
    connected: Effect.map(Effect.forEach(MCP_SERVERS, toolsOf, { concurrency: "unbounded" }), Arr.flatten),
    disconnected: (name: string) =>
      Option.map(
        Arr.findFirst(MCP_SERVERS, (id) => name.startsWith(toolNameOf(id, ""))),
        (id) => text(unavailable(id, { _tag: "SignedOut" }).message, true),
      ),
  };
});
